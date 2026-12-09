import assert from "node:assert/strict";
import dns from "node:dns";
import { syncBuiltinESMExports } from "node:module";
import { mock } from "node:test";
import { createMocks } from "node-mocks-http";
import type { GetServerSidePropsContext, NextApiRequest, NextApiResponse } from "next";
import {
    ListCompaniesByIdentityDocument,
    ListIdentitiesDocument,
    ListJobsByIdentityDocument,
    ListProductsByIdentityDocument,
} from "../../src/generated/graphql";

const source = "https://tribe.example";
const liberland = { id: "liberland-id", name: "Liberland", serverURL: source, slug: "liberland" };
const sponsian = { id: "c-own", serverURL: source, name: "Sponsian Studios", description: "Studio", identity: liberland };

/** Products list one page of 25, companies list one, jobs fail. */
const tribeResponses: Record<string, object> = {
    [ListIdentitiesDocument]: { Identities: { docs: [liberland], hasNextPage: false } },
    [ListProductsByIdentityDocument]: {
        Products: {
            docs: [
                {
                    id: "p-own",
                    serverURL: source,
                    name: "Sponsian lending",
                    description: "Loans   for members",
                    priceInUSDEnabled: true,
                    priceInUSD: 250000,
                    company: sponsian,
                },
            ],
            totalDocs: 25,
            hasNextPage: true,
        },
    },
    [ListCompaniesByIdentityDocument]: { Companies: { docs: [sponsian], totalDocs: 1, hasNextPage: false } },
};

type GraphqlRequest = { query: string };

export const tribeHomeChecks = {
    tribeHomeListings: async () => {
        const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
        syncBuiltinESMExports();
        const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
            const request = new Request(input, init);
            assert.equal(new URL(request.url).origin, source);
            const body = (await request.json()) as GraphqlRequest;
            if (body.query === ListJobsByIdentityDocument) {
                return Response.json({ errors: [{ message: "Jobs are down" }] });
            }
            const data = tribeResponses[body.query];
            return data ? Response.json({ data }) : Response.json({ errors: [{ message: "Not part of this check" }] });
        });
        try {
            const React = await import("react");
            const { renderToStaticMarkup } = await import("react-dom/server");
            const { PublicContent } = await import("../../src/aiDiscovery/PublicContent");
            const { BACKEND_URL } = await import("../../src/backendUrl");
            const { buildPageMarkdown } = await import("../../src/server/markdown/utils");
            const { getTribeHomeByIdProps } = await import("../../src/server/tribeHomePage");
            const { encodeServerUrlSegment, routes } = await import("../../src/routes");

            // A slugged tribe on the default backend: its address is its homepage, its profile is under /detail.
            const onDefault = { id: liberland.id, serverURL: BACKEND_URL, slug: liberland.slug };
            assert.equal(routes.tribes.home.getLink(onDefault), "/tribes/liberland");
            assert.equal(routes.tribes.detail.getLink(onDefault), "/tribes/liberland/detail");
            assert.equal(
                routes.tribes.detail.getLink(liberland),
                `/tribes/liberland-id/${encodeServerUrlSegment(source)}`,
                "Tribes on other backends keep source-qualified addresses",
            );

            const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: "GET" });
            const context: GetServerSidePropsContext<{ id: string; serverUrl: string }> = {
                params: { id: liberland.id, serverUrl: encodeServerUrlSegment(source) },
                query: {},
                req,
                res,
                resolvedUrl: `/tribes/liberland-id/${encodeServerUrlSegment(source)}/home`,
            };
            const page = (await getTribeHomeByIdProps(context)) as {
                props: {
                    jsonLd: Array<Record<string, unknown>>;
                    canonicalPath: string;
                    content?: Parameters<typeof PublicContent>[0]["content"];
                };
            };
            const content = page.props.content!;
            assert.deepEqual(
                content.sections?.map((section) => section.title),
                [
                    "Products and services in Liberland",
                    "Companies in Liberland",
                    "Jobs in Liberland could not be loaded right now",
                ],
                "Shopping comes first and a failed category is not shown as empty",
            );
            assert.equal(content.sections?.[0].items[0].description, "$2,500.00 · by Sponsian Studios · Loans for members");
            assert.match(content.description, /add \?q= and your words to this address/);
            const links = Object.fromEntries(content.links.map((link) => [link.name, link.url]));
            assert.match(links["All 25 products and services in Liberland"], /^\/products-services\?tribeId=liberland-id&/);
            assert.match(links["Search Liberland for “coffee”"], /\/home\?q=coffee$/);
            assert.equal(links["Liberland profile"], `/tribes/liberland-id/${encodeServerUrlSegment(source)}`);
            assert(!content.links.some((link) => link.name.includes("jobs in Liberland")), "No list link for a failed category");
            const products = page.props.jsonLd.find((entry) => entry["@type"] === "ItemList" && entry.numberOfItems === 25);
            assert(products, "The products list is in the JSON-LD with its full count");

            const html = renderToStaticMarkup(React.createElement(PublicContent, { content }));
            assert(html.indexOf("Sponsian lending") < html.indexOf("Companies in Liberland"));
            const markdown = buildPageMarkdown({ canonicalPath: page.props.canonicalPath, content });
            assert.match(markdown, /## Products and services in Liberland/);
            assert.match(markdown, /### \[Sponsian lending\]\([^)]+\/products-services\/p-own\//);
            assert.match(markdown, /\$2,500\.00 · by Sponsian Studios/);
        } finally {
            fetchMock.mock.restore();
            lookup.mock.restore();
            syncBuiltinESMExports();
        }
        return true;
    },
};
