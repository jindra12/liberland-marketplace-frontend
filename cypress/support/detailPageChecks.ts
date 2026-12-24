import assert from "node:assert/strict";
import dns from "node:dns";
import { syncBuiltinESMExports } from "node:module";
import { mock } from "node:test";
import { createMocks } from "node-mocks-http";
import type { GetServerSidePropsContext, GetServerSidePropsResult, NextApiRequest, NextApiResponse } from "next";

const source = "https://shop.example";
// What Payload answers for a draft, deleted or unknown record.
const notFound = { message: "Not Found", extensions: { statusCode: 404 }, path: ["Product"] };

type PageResult = { result: GetServerSidePropsResult<object>; status: number };

/** Renders a product page's server props against one canned backend reply. */
const renderProductPage = async (reply: () => Response): Promise<PageResult> => {
    const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
    syncBuiltinESMExports();
    const fetchMock = mock.method(globalThis, "fetch", async () => reply());
    try {
        const { createDetailPageProps } = await import("../../src/server/detailPage");
        const { fetchProductById } = await import("../../src/server/queries");
        const { buildProductPageMetadata } = await import("../../src/detailMetadata/products");
        const { encodeServerUrlSegment } = await import("../../src/routes");
        const getServerSideProps = createDetailPageProps({
            fetcher: fetchProductById,
            buildVariables: (params) => (params.id ? { id: params.id } : null),
            selectEntity: (data) => data.Product,
            buildMetadata: buildProductPageMetadata,
            buildCanonicalPath: (params, encodedServerUrl) => `/products-services/${params.id}/${encodedServerUrl}`,
        });
        const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: "GET" });
        const context: GetServerSidePropsContext<{ id: string; serverUrl: string }> = {
            params: { id: "p-gone", serverUrl: encodeServerUrlSegment(source) },
            query: {},
            req,
            res,
            resolvedUrl: "/products-services/p-gone",
        };
        const result = await getServerSideProps(context);
        return { result, status: res.statusCode };
    } finally {
        fetchMock.mock.restore();
        lookup.mock.restore();
        syncBuiltinESMExports();
    }
};

export const detailPageChecks = {
    detailPageStatus: async () => {
        const delisted = await renderProductPage(() => Response.json({ errors: [notFound], data: { Product: null } }));
        assert.deepEqual(delisted.result, { notFound: true }, "A delisted or missing record is gone, not unavailable");

        const failing = await renderProductPage(() =>
            Response.json({ errors: [{ message: "Database timeout", extensions: { statusCode: 500 } }] }),
        );
        assert.equal(failing.status, 503, "A backend error is still a temporary outage");
        assert("props" in failing.result);

        const mixed = await renderProductPage(() =>
            Response.json({ errors: [notFound, { message: "Database timeout", extensions: { statusCode: 500 } }] }),
        );
        assert.equal(mixed.status, 503, "Only an answer that is entirely not-found becomes a 404");

        const offline = await renderProductPage(() => new Response("Bad gateway", { status: 502 }));
        assert.equal(offline.status, 503, "An unreachable backend is still a temporary outage");
        return true;
    },
    detailPageLimits: async () => {
        const { createCollectionPageProps } = await import("../../src/server/collectionPage");
        const { createDetailPageProps } = await import("../../src/server/detailPage");
        const { createPublicShellPageProps } = await import("../../src/server/jsonLd/utils");
        const { buildProductPageMetadata } = await import("../../src/detailMetadata/products");
        const { encodeServerUrlSegment } = await import("../../src/routes");
        const { checkPageLimit, getClientRateLimitKey } = await import("../../src/server/security/rateLimits");
        const { CLIENT_PAGES_PER_MINUTE, MAX_ACTIVE_PAGES_PER_CLIENT } = await import("../../src/server/security/constants");
        const gate = Promise.withResolvers<void>();
        const getProductProps = createDetailPageProps({
            fetcher: async () => {
                await gate.promise;
                return { Product: null };
            },
            buildVariables: (params) => ({ id: params.id }),
            selectEntity: (data) => data.Product,
            buildMetadata: buildProductPageMetadata,
            buildCanonicalPath: (params, encodedServerUrl) => `/products-services/${params.id}/${encodedServerUrl}`,
        });
        const createContext = (address: string, query: Record<string, string>, path: string) => {
            const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: "GET" });
            Object.assign(req, { socket: { remoteAddress: address } });
            const params = { id: "p-1", serverUrl: encodeServerUrlSegment(source) };
            return { params, query, req, res, resolvedUrl: `${path}?${new URLSearchParams(query).toString()}` };
        };
        const openProduct = (address: string, query: Record<string, string> = {}) => {
            const context = createContext(address, query, "/products-services/p-1");
            return { context, result: getProductProps(context) };
        };
        const open = Array.from({ length: MAX_ACTIVE_PAGES_PER_CLIENT }, () => openProduct("192.0.2.60"));
        const busy = openProduct("192.0.2.60", { format: "markdown" });
        const other = openProduct("192.0.2.61");
        await busy.result;
        assert.equal(busy.context.res.statusCode, 503);
        assert.equal(busy.context.res.getHeader("Retry-After"), "5");
        assert.equal(busy.context.res.getHeader("Cache-Control"), "private, no-store");
        assert.match(busy.context.res._getData(), /Too many pages were requested at once\. Retry in 5 seconds/);
        gate.resolve();
        const answers = await Promise.all([...open, other].map((page) => page.result));
        assert(answers.every((answer) => "notFound" in answer), "Admitted pages and other clients are answered as usual");
        assert("notFound" in (await openProduct("192.0.2.60").result), "A finished page frees its place");

        const spent = getClientRateLimitKey({ headers: {}, socket: { remoteAddress: "192.0.2.62" } });
        await Array.from({ length: CLIENT_PAGES_PER_MINUTE }).reduce<Promise<unknown>>(
            (previous) => previous.then(() => checkPageLimit(spent)),
            Promise.resolve(),
        );
        const openRefused = async (
            getProps: ReturnType<typeof createCollectionPageProps>,
            query: Record<string, string>,
            path: string,
        ) => {
            const context = createContext("192.0.2.62", query, path);
            const answer = await getProps(context);
            assert.equal(context.res.statusCode, 429);
            assert(Number(context.res.getHeader("Retry-After")) > 0);
            assert("props" in answer);
            const props = await answer.props;
            assert.equal(props.canonicalPath, path);
            assert.match(props.content?.description ?? "", /Retry in \d+ seconds/);
        };
        await openRefused(createCollectionPageProps("/companies"), { tribe: "Liberland" }, "/companies");
        await openRefused(createPublicShellPageProps("/"), { q: "coffee" }, "/");
        return true;
    },
};
