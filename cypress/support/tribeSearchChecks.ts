import assert from "node:assert/strict";
import dns from "node:dns";
import { mock } from "node:test";
import { syncBuiltinESMExports } from "node:module";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ServerCallContext } from "@a2a-js/sdk/server";
import { createMocks } from "node-mocks-http";
import type { NextApiRequest, NextApiResponse } from "next";
import { TRIBE_ENTITIES } from "../../src/tribeSearch/constants";
import { ListCompaniesByIdentityDocument, ListJobsByIdentityDocument, ListProductsByIdentityDocument, ListIdentitiesDocument, TribeNetworkDocument } from "../../src/generated/graphql";
import type { TribeListing, TribeSearchInput } from "../../src/tribeSearch/types";

const source = "https://tribe.example";
const tribe = { id: "liberland-id", name: "Liberland" };
const ally = { id: "prospera-id", name: "Prospera" };
const network = { TribeNetwork: [{ distance: 0, tribe }, { distance: 1, tribe: { ...ally, slug: "prospera", serverURL: source } }] };
const listing: TribeListing = {
    docs: [
        { id: "listing-id", name: "Coffee company", title: "Developer", description: "Tribe-affiliated listing" },
        { id: "ally-listing-id", name: "Roatan roasters", title: "Roaster", description: "Ally listing", identity: ally, companyIdentityId: ally.id },
    ],
    totalDocs: 55,
    hasNextPage: true,
};

const withPublicDns = async (check: () => Promise<void>) => {
    const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
    syncBuiltinESMExports();
    try {
        await check();
    } finally {
        lookup.mock.restore();
        syncBuiltinESMExports();
    }
    return true;
};

export const tribeSearchChecks = {
    tribeSearchGraphql: async () => withPublicDns(async () => {
        const { fetchTribeSearchMetadata } = await import("../../src/server/tribeSearch/utils");
        const requests: Array<{ query: string; variables: { identityIds?: string[]; searchTerm?: string; page: number; limit: number } }> = [];
        const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
            const request = new Request(input, init);
            assert.equal(request.url, `${source}/api/graphql`);
            assert.equal(request.headers.get("authorization"), null);
            const body = await request.json() as typeof requests[number];
            requests.push(body);
            if (body.query === ListIdentitiesDocument) {
                return Response.json({ data: { Identities: { docs: [tribe], hasNextPage: false } } });
            }
            if (body.query === TribeNetworkDocument) {
                return Response.json({ data: network });
            }
            assert.equal(body.variables.page, 2);
            assert.equal(body.variables.limit, 5);
            switch (body.query) {
                case ListCompaniesByIdentityDocument:
                    return Response.json({ data: { Companies: listing } });
                case ListProductsByIdentityDocument:
                    return Response.json({ data: { Products: listing } });
                case ListJobsByIdentityDocument:
                    return Response.json({ data: { Jobs: listing } });
                default:
                    throw new Error("Unexpected query: must reuse a generated tribe-filtered document.");
            }
        });
        try {
            await Promise.all(TRIBE_ENTITIES.map(async (entity) => {
                const metadata = await fetchTribeSearchMetadata({ entity, tribe: "liberland", serverUrl: source, page: 2, limit: 5 });
                assert.match(metadata.description, /Liberland's market: Liberland and its allied tribes Prospera/);
                const allyItem = metadata.content.items.find((item) => item.name === "Roatan roasters");
                assert.deepEqual(allyItem?.affiliation?.name, "Prospera", "An ally's record keeps its own tribe");
                assert.equal(allyItem?.market?.name, "Liberland");
                assert.equal(allyItem?.market?.via.name, "Prospera");
                assert.equal(metadata.content.items.find((item) => item.name === "Coffee company")?.market, undefined);
                assert.match(metadata.canonicalPath, /tribeId=liberland-id/);
                assert.match(metadata.canonicalPath, /limit=5/);
                assert.equal(metadata.extraLinks.length, 2);
                metadata.extraLinks.forEach((link) => {
                    const url = new URL(link.href, source);
                    assert.equal(url.searchParams.get("tribeId"), tribe.id);
                    assert.equal(url.searchParams.get("serverUrl"), source);
                    assert.equal(url.searchParams.get("limit"), "5");
                });
                const graph = JSON.stringify(metadata.jsonLd);
                assert.match(graph, /listing-id/);
                assert.match(graph, /"numberOfItems":55/);
                assert.match(graph, /"position":6/);
                assert.match(graph, /"name":"next"/);
                assert.match(graph, /74726962652e6578616d706c65/);
                if (entity === "companies") {
                    assert.match(graph, /"memberOf":\{[^}]*"name":"Prospera"/, "An ally's company is a member of the ally");
                }
            }));
            const listings = requests.filter((request) => request.variables.page === 2);
            assert.equal(listings.length, 3);
            listings.forEach((request) => assert.deepEqual(request.variables.identityIds, [tribe.id, ally.id]));
            requests.length = 0;
            const strict = await fetchTribeSearchMetadata({ entity: "jobs", tribe: "liberland", serverUrl: source, page: 2, limit: 5, strict: true });
            assert(!requests.some((request) => request.query === TribeNetworkDocument), "strict skips the allies lookup");
            assert.deepEqual(requests.find((request) => request.variables.page === 2)?.variables.identityIds, [tribe.id]);
            assert.match(strict.canonicalPath, /strict=true/);
            assert.match(strict.description, /affiliated with the Liberland tribe/);
        } finally {
            fetchMock.mock.restore();
        }
    }),
    tribeSearchSafety: async () => withPublicDns(async () => {
        const { fetchTribeSearchMetadata } = await import("../../src/server/tribeSearch/utils");
        const { selectTribe, tribeSearchSchema } = await import("../../src/tribeSearch/utils");
        assert.deepEqual(selectTribe([tribe], "LIBERLAND"), tribe);
        assert.throws(() => selectTribe([{ id: "other", name: "Liberland fans" }], "Liberland"), /No tribe/);
        assert.throws(() => selectTribe([tribe, { id: "second", name: "LIBERLAND" }], "Liberland"), /Ambiguous.*second/);
        [
            { entity: "users", tribe: "Liberland" },
            { entity: "companies" },
            { entity: "jobs", tribe: "Liberland", page: -1 },
            { entity: "products", tribe: "Liberland", limit: 101 },
            { entity: "jobs", tribe: ["Liberland"] },
        ].forEach((input) => assert.equal(tribeSearchSchema.safeParse(input).success, false));
        const fetchMock = mock.method(globalThis, "fetch", async () => Response.json({ data: {
            Identities: { docs: [], hasNextPage: false },
        } }));
        try {
            await assert.rejects(fetchTribeSearchMetadata({ entity: "companies", tribe: "Unknown", serverUrl: source, page: 1, limit: 20 }), /No tribe/);
            assert.equal(fetchMock.mock.callCount(), 1, "No unfiltered listing query after a missing tribe");
            await assert.rejects(fetchTribeSearchMetadata({ entity: "jobs", tribe: "Liberland", serverUrl: "https://127.0.0.1", page: 1, limit: 20 }));
            assert.equal(fetchMock.mock.callCount(), 1, "Private sources blocked before network access");
        } finally {
            fetchMock.mock.restore();
        }
    }),
    tribeSearchReplyLimits: async () => withPublicDns(async () => {
        const { fetchTribeSearchResult } = await import("../../src/server/tribeSearch/utils");
        const { fetchServerQuery } = await import("../../src/server/utils");
        const repeat = <TItem>(count: number, build: (index: number) => TItem) => Array.from({ length: count }, (_, index) => build(index));
        const allies = repeat(300, (index) => ({ distance: 1, tribe: { id: `ally-${index}`, name: "Ally ".repeat(1_000), slug: null } }));
        const requestedAllies: number[] = [];
        const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
            const body = await new Request(input, init).json() as { query: string; variables: { identityIds?: string[] } };
            switch (body.query) {
                case ListIdentitiesDocument:
                    return Response.json({ data: { Identities: { docs: [tribe], hasNextPage: false } } });
                case TribeNetworkDocument:
                    return Response.json({ data: { TribeNetwork: allies } });
                case ListCompaniesByIdentityDocument:
                    requestedAllies.push(body.variables.identityIds!.length);
                    return Response.json({ data: { Companies: {
                        docs: repeat(300, (index) => ({ id: `company-${index}`, name: "Company", description: "x".repeat(200) })),
                        totalDocs: 300, hasNextPage: true,
                    } } });
                default:
                    return Response.json({ data: { Post: { id: "post", content: "x".repeat(150_000), description: "x".repeat(50_000) } } });
            }
        });
        try {
            const input: TribeSearchInput = { entity: "companies", tribe: "Liberland", serverUrl: "https://long-lists.example", page: 1, limit: 20 };
            const { listing, allies: kept } = await fetchTribeSearchResult(input);
            assert.equal(listing.docs.length, 20, "A page holds the records that were asked for");
            assert.equal(listing.totalDocs, 300);
            assert.equal(kept.length, 100);
            assert.equal(kept[0].name.length, 500);
            assert.deepEqual(requestedAllies, [101]);
            const { Post } = await fetchServerQuery<{ Post: { content: string; description: string } }, object>("query Post", { id: "post" }, source);
            assert.equal(Post.content.length, 100_000);
            assert.equal(Post.description.length, 50_000, "The longest text the marketplace accepts arrives whole");
        } finally {
            fetchMock.mock.restore();
        }
    }),
    tribeSearchScanSize: async () => withPublicDns(async () => {
        const { fetchTribeSearchResult } = await import("../../src/server/tribeSearch/utils");
        const state = { pages: 0, description: "" };
        const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
            const body = await new Request(input, init).json() as { query: string; variables: { page: number } };
            if (body.query !== ListJobsByIdentityDocument) {
                return Response.json({ data: { Identities: { docs: [tribe], hasNextPage: false }, ...network } });
            }
            state.pages += 1;
            const docs = Array.from({ length: 100 }, (_, index) => ({ id: `job-${body.variables.page}-${index}`, title: "Barista", description: state.description }));
            return Response.json({ data: { Jobs: { docs, totalDocs: 1000, hasNextPage: body.variables.page < 10 } } });
        });
        const input: TribeSearchInput = { entity: "jobs", tribe: "Liberland", serverUrl: source, q: "barista", page: 1, limit: 20 };
        try {
            state.description = "x".repeat(2_000);
            assert.equal((await fetchTribeSearchResult(input)).listing.totalDocs, 1000, "Every listing is searched");
            state.pages = 0;
            state.description = "x".repeat(18_000);
            await assert.rejects(fetchTribeSearchResult(input), /Browse the paginated collection instead/);
            assert.equal(state.pages, 6, "A scan ends once it has read enough text");
        } finally {
            fetchMock.mock.restore();
        }
    }),
    tribeSearchDeadline: async () => withPublicDns(async () => {
        const { default: searchTribe } = await import("../../src/pages/api/search/tribe");
        const { default: searchMarket } = await import("../../src/pages/api/search");
        const { createSearchAgentTransport } = await import("../../src/server/a2a/utils");
        const { REQUEST_TIMEOUT_MS } = await import("../../src/server/security/constants");
        const state = { requests: 0, deadline: new AbortController() };
        const timeout = AbortSignal.timeout.bind(AbortSignal);
        const deadlines = mock.method(AbortSignal, "timeout", (ms: number) => ms === REQUEST_TIMEOUT_MS ? state.deadline.signal : timeout(ms));
        // Every tribe page announces another one, and the deadline passes during the second.
        const fetchMock = mock.method(globalThis, "fetch", async () => {
            state.requests += 1;
            if (state.requests === 2) {
                state.deadline.abort(new DOMException("The deadline has passed.", "TimeoutError"));
            }
            return Response.json({ data: { Identities: { docs: [], hasNextPage: true } } });
        });
        const run = async (search: () => Promise<number>) => {
            state.requests = 0;
            state.deadline = new AbortController();
            assert.equal(await search(), 2, "No backend read starts after the request's deadline");
        };
        const get = (handler: typeof searchTribe, query: NextApiRequest["query"]) => async () => {
            const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: "GET", query });
            await handler(req, res);
            assert.equal(res.statusCode, 502);
            assert.equal((res._getJSONData() as { code: string }).code, "BACKEND_SEARCH_FAILED");
            return state.requests;
        };
        try {
            await run(get(searchTribe, { entity: "companies", tribe: "Liberland", serverUrl: source }));
            await run(get(searchMarket, { q: "coffee", tribe: "Liberland", serverUrl: source }));
            await run(async () => {
                await createSearchAgentTransport("deadline-check").handle(JSON.stringify({
                    jsonrpc: "2.0", id: 1, method: "SendMessage",
                    params: { message: { messageId: "m", role: "ROLE_USER", parts: [{ data: { entity: "companies", tribe: "Liberland", serverUrl: source } }] } },
                }), new ServerCallContext({ requestedVersion: "1.0" }));
                return state.requests;
            });
        } finally {
            fetchMock.mock.restore();
            deadlines.mock.restore();
        }
    }),
    tribeSearchOwners: async () => {
        const { createOwnerLookup, buildTribeListingMetadata } = await import("../../src/tribeSearch/utils");
        const { buildTribeJsonResponse } = await import("../../src/server/tribeSearch/results/utils");
        const reads = { ids: 0 };
        const allies = Array.from({ length: 100 }, (_, index) => ({
            get id() {
                reads.ids += 1;
                return `ally-${index}`;
            },
            name: `Ally ${index}`,
        }));
        const owner = createOwnerLookup("products", tribe, allies);
        assert.equal(owner({ id: "p", companyIdentityId: "ally-4" }).name, "Ally 4");
        assert.equal(owner({ id: "p", company: { id: "c", name: "Company", identity: { id: "ally-5", name: "" } } }).name, "Ally 5");
        assert.equal(owner({ id: "p", identity: { id: "ally-5", name: "" } }), tribe, "A product's tribe is its company's");
        assert.equal(owner({ id: "p", companyIdentityId: "elsewhere" }), tribe);
        const docs = Array.from({ length: 100 }, (_, index) => ({ id: `c-${index}`, name: "Company", identity: { id: `ally-${index}`, name: "" } }));
        const input: TribeSearchInput = { entity: "companies", page: 1, limit: 100 };
        const result = { input, tribe, allies, serverUrl: source, listing: { docs, totalDocs: 100, hasNextPage: false } };
        reads.ids = 0;
        const json = buildTribeJsonResponse(result);
        const metadata = buildTribeListingMetadata(input, tribe, source, result.listing, allies);
        assert.equal(json.docs[42].via?.name, "Ally 42");
        assert.equal(metadata.content.items[42].market?.via.name, "Ally 42");
        assert(reads.ids < 2_000, `Records look their tribe up; the allies were read ${reads.ids} times`);
        return true;
    },
    tribeSearchDiscovery: async () => {
        const { buildIdentityPageMetadata } = await import("../../src/detailMetadata/identity");
        const { SEO_BY_ROUTE } = await import("../../src/shellPage/seo");
        const metadata = buildIdentityPageMetadata({ ...tribe, serverURL: source }, "/tribes/liberland-id/source");
        const graph = JSON.stringify(metadata.jsonLd);
        ["/companies?tribeId=", "/products-services?tribeId=", "/jobs?tribeId="].forEach((path) => assert(graph.includes(path)));
        assert.match(graph, /subjectOf/);
        ["/", "/companies", "/products-services", "/jobs", "/tribes"].forEach((route) => {
            const graph = JSON.stringify(SEO_BY_ROUTE[route].buildJsonLd?.(route, 1));
            TRIBE_ENTITIES.forEach((entity) => assert(graph.includes(`/api/search/tribe?entity=${entity}&tribe={tribe}`)));
        });
        return true;
    },
    aiDiscoverySsr: async () => {
        const React = await import("react");
        const { renderToStaticMarkup } = await import("react-dom/server");
        const { DiscoveryGuide } = await import("../../src/aiDiscovery/DiscoveryGuide");
        const html = renderToStaticMarkup(React.createElement(DiscoveryGuide, { searchPath: "/" }));
        assert.match(html, /class="[^"]*screen-reader-only/);
        assert.match(html, /href="\/llms.txt"/);
        assert.match(html, /href="\/LLM.txt"/);
        assert.match(html, /JSON-LD/);
        assert.match(html, /href="\/tribes"/);
        TRIBE_ENTITIES.forEach((entity) => assert(html.includes(`/api/search/tribe?entity=${entity}&amp;tribe=Liberland&amp;format=json`)));
        assert.match(html, /aria-hidden="true"/);
        assert.equal((html.match(/tabindex="-1"/g) || []).length, 7, "Every guide link is kept out of the tab order");
        assert(html.includes("/api/search?q=coffee&amp;format=json"));
        assert(!html.includes("display:none"));
        return true;
    },
    aiDiscoverySearchHint: async () => {
        const React = await import("react");
        const { renderToStaticMarkup } = await import("react-dom/server");
        const { DiscoveryGuide } = await import("../../src/aiDiscovery/DiscoveryGuide");
        const { getDiscoverySearchPath } = await import("../../src/aiDiscovery/utils");
        const { SITE_URL } = await import("../../src/siteUrl");
        assert.equal(getDiscoverySearchPath("/tribes/[id]", "/tribes/liberterra?q=tea#top"), "/tribes/liberterra");
        assert.equal(getDiscoverySearchPath("/tribes/[id]/[serverUrl]", "/tribes/tribe-id/server"), "/");
        assert.equal(getDiscoverySearchPath("/companies", "/companies?tribe=liberterra"), "/");
        assert.equal(getDiscoverySearchPath("/", "/?q=coffee"), "/");
        const firstParagraph = (searchPath: string) => {
            const html = renderToStaticMarkup(React.createElement(DiscoveryGuide, { searchPath }));
            const text = html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
            assert(text.startsWith("To find something specific, search for it"), text.slice(0, 80));
            assert(!text.includes("not visible"));
            return text.slice(0, text.indexOf("search before concluding"));
        };
        const tribeHome = firstParagraph("/tribes/liberterra");
        assert(tribeHome.includes(`add ?q= and your words to ${SITE_URL}/tribes/liberterra,`));
        assert(tribeHome.includes(`${SITE_URL}/tribes/liberterra?q=coffee`));
        assert(tribeHome.includes("lists only a selection of the tribe's market"));
        const anyPage = firstParagraph("/");
        assert(anyPage.includes(`add ?q= and your words to ${SITE_URL}/,`));
        assert(anyPage.includes(`${SITE_URL}/?q=coffee`));
        assert(anyPage.includes(`search its homepage the same way, for example ${SITE_URL}/tribes/liberterra?q=coffee`));
        return true;
    },
    aiDiscoveryPagination: async () => {
        const { SEO_BY_ROUTE } = await import("../../src/shellPage/seo");
        const { buildPaginationLinks } = await import("../../src/shellPage/utils");
        const data = {
            items: [{ name: "Liberland", url: `${source}/tribes/tribe-id/server`, description: "A tribe" }],
            page: 2, totalItems: 55, totalPages: 3, hasNextPage: true,
        };
        const graph = JSON.stringify(SEO_BY_ROUTE["/tribes"].buildJsonLd?.("/tribes?page=2", 2, data));
        assert.match(graph, /"numberOfItems":55/);
        assert.match(graph, /"name":"Next page"/);
        assert.match(graph, /\/tribes\?page=3/);
        assert.match(graph, /"name":"Previous page"/);
        assert(graph.includes(data.items[0].url));
        const last = JSON.stringify(SEO_BY_ROUTE["/tribes"].buildJsonLd?.("/tribes?page=3", 3, { ...data, page: 3, hasNextPage: false }));
        assert(!last.includes('"name":"Next page"'));
        buildPaginationLinks("/companies?tribeId=tribe-id&serverUrl=https%3A%2F%2Ftribe.example&limit=5&page=2", 2, true).forEach((link) => {
            const url = new URL(link.href, source);
            assert.equal(url.searchParams.get("tribeId"), "tribe-id");
            assert.equal(url.searchParams.get("serverUrl"), source);
            assert.equal(url.searchParams.get("limit"), "5");
        });
        return true;
    },
    tribeSearchMcp: async () => withPublicDns(async () => {
        const { createNswapMcpServer } = await import("../../src/mcp/server");
        const calls: Array<{ name: string; arguments: { entity: string; where?: { AND: Array<Record<string, { equals?: string | boolean; in?: string[] }>> } } }> = [];
        const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
            const request = new Request(input, init);
            if (request.url === `${source}/api/graphql`) {
                const body = await request.json() as { query: string };
                assert.equal(body.query, TribeNetworkDocument, "Only the allies lookup goes through GraphQL");
                return Response.json({ data: network });
            }
            assert.equal(request.url, `${source}/api/mcp`);
            assert.equal(request.headers.get("authorization"), null);
            if (request.method !== "POST") {
                return new Response(null, { status: 405 });
            }
            const body = await request.json() as { id?: number; method: string; params: { protocolVersion: string } & typeof calls[number] };
            if (body.method === "initialize") {
                return Response.json({ jsonrpc: "2.0", id: body.id, result: { protocolVersion: body.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "test-backend", version: "1.0.0" } } });
            }
            if (body.method === "tools/call") {
                calls.push(body.params);
                const claimed = { serverURL: "https://elsewhere.example" };
                const value = body.params.arguments.entity === "identities"
                    ? { docs: [{ ...tribe, ...claimed }], hasNextPage: false }
                    : { ...listing, docs: listing.docs.map((doc) => ({ ...doc, ...claimed, company: { id: "c-1", name: "Company", ...claimed } })) };
                return Response.json({ jsonrpc: "2.0", id: body.id, result: { content: [{ type: "text", text: JSON.stringify(value) }] } });
            }
            return new Response(null, { status: 202 });
        });
        const server = createNswapMcpServer(undefined, source, "tribe-search-test");
        const client = new Client({ name: "tribe-search-tests", version: "1.0.0" });
        const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
        try {
            await server.connect(serverTransport);
            await client.connect(clientTransport);
            const tools = await client.listTools();
            assert(tools.tools.some((tool) => tool.name === "find_by_tribe" && tool.annotations?.readOnlyHint));
            await Promise.all(TRIBE_ENTITIES.map(async (entity) => {
                const args: TribeSearchInput = { entity, tribe: "Liberland", page: 1, limit: 20 };
                const result = await client.callTool({ name: "find_by_tribe", arguments: args });
                assert(!result.isError);
                assert.match(JSON.stringify(result), /Coffee company/);
                assert.match(JSON.stringify(result), /tribe\.example/);
                assert.doesNotMatch(JSON.stringify(result), /elsewhere\.example/, "Records come from the backend that was asked");
                assert.match(JSON.stringify(result), /Every record here is a Liberland record/);
            }));
            const listings = calls.filter((call) => call.arguments.entity !== "identities");
            assert.equal(listings.length, 3);
            listings.forEach((call) => {
                assert.equal(call.name, "list_entities");
                const field = call.arguments.entity === "companies" ? "identity" : "companyIdentityId";
                assert(call.arguments.where?.AND.some((filter) => filter[field]?.in?.join() === [tribe.id, ally.id].join()));
                assert(!call.arguments.where?.AND.some((filter) => filter._status), "Published-only access is enforced by anonymous backend reads");
            });
            calls.length = 0;
            const strict = await client.callTool({ name: "find_by_tribe", arguments: { entity: "jobs", tribe: "Liberland", strict: true } });
            assert(!strict.isError);
            const strictCall = calls.find((call) => call.arguments.entity === "jobs");
            assert(strictCall?.arguments.where?.AND.some((filter) => filter.companyIdentityId?.in?.join() === tribe.id));
        } finally {
            await client.close();
            await server.close();
            fetchMock.mock.restore();
        }
    }),
};
