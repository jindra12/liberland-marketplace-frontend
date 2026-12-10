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
};
