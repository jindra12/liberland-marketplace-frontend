import assert from "node:assert/strict";
import dns from "node:dns";
import { syncBuiltinESMExports } from "node:module";
import { mock } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMocks } from "node-mocks-http";
import type { NextApiRequest, NextApiResponse } from "next";
import { SemanticSearchDocument, TrackAnalyticsEventDocument } from "../../src/generated/graphql";

const source = "https://search.example";
const ownBackend = "https://backend.nswap.io";
const clientKey = "search-tracking-client";

type TrackedSearch = {
    type: string;
    distinctId: string;
    metadata: Record<string, string | number>;
};

type GraphQLRequest = {
    query: string;
    variables: { input: TrackedSearch };
};

type McpRequest = {
    id?: number;
    method: string;
    params: { protocolVersion: string; name: string; arguments: { page: number } };
};

type SearchBackend = (request: Request) => Promise<Response>;

const searchPage = (docs: object[]) => ({ Searches: { docs, totalDocs: docs.length, hasNextPage: false } });

const product = {
    title: "Coffee beans",
    priority: 0,
    doc: { relationTo: "products", value: { id: "beans", serverURL: source, name: "Coffee beans", description: "Roasted" } },
};

/**
 * Runs `check` with `source` answering searches and the marketplace's own backend recording them.
 * `trackingStatus` other than 200 makes the recording fail.
 */
const withSearchBackends = async (
    answer: SearchBackend,
    check: (tracked: TrackedSearch[]) => Promise<void>,
    trackingStatus = 200,
) => {
    const tracked: TrackedSearch[] = [];
    const configuredBackend = process.env.REACT_APP_BACKEND_URL;
    process.env.REACT_APP_BACKEND_URL = ownBackend;
    const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
    syncBuiltinESMExports();
    const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        if (request.url !== `${ownBackend}/api/graphql`) {
            return answer(request);
        }
        const body = (await request.json()) as GraphQLRequest;
        assert.equal(body.query, TrackAnalyticsEventDocument, "The own backend only records searches here");
        assert.equal(request.headers.get("authorization"), null, "Searches are recorded anonymously");
        tracked.push(body.variables.input);
        return trackingStatus === 200
            ? Response.json({
                  data: { trackAnalyticsEvent: { success: true, analytics: { distinctId: "agent", sessionId: "session" } } },
              })
            : new Response("Analytics is down", { status: trackingStatus });
    });
    try {
        await check(tracked);
    } finally {
        fetchMock.mock.restore();
        lookup.mock.restore();
        syncBuiltinESMExports();
        process.env.REACT_APP_BACKEND_URL = configuredBackend;
    }
    return true;
};

/** A backend that answers MCP `search_entities` with two products and GraphQL semantic search with three sources. */
const searchBackend: SearchBackend = async (request) => {
    if (request.url === `${source}/api/graphql`) {
        const body = (await request.json()) as { query: string };
        assert.equal(body.query, SemanticSearchDocument);
        return Response.json({
            data: { semanticSearch: { answer: "Three roasters", sources: [{ id: "a" }, { id: "b" }, { id: "c" }] } },
        });
    }
    assert.equal(request.url, `${source}/api/mcp`);
    if (request.method !== "POST") {
        return new Response(null, { status: 405 });
    }
    const body = (await request.json()) as McpRequest;
    if (body.method === "initialize") {
        return Response.json({
            jsonrpc: "2.0",
            id: body.id,
            result: {
                protocolVersion: body.params.protocolVersion,
                capabilities: { tools: {} },
                serverInfo: { name: "search-backend", version: "1.0.0" },
            },
        });
    }
    if (body.method === "tools/call") {
        assert.equal(body.params.name, "search_entities");
        const value = { docs: [{ id: "beans" }, { id: "grinder" }], totalDocs: 2, hasNextPage: false };
        return Response.json({ jsonrpc: "2.0", id: body.id, result: { content: [{ type: "text", text: JSON.stringify(value) }] } });
    }
    return new Response(null, { status: 202 });
};

const withMcpClient = async (check: (client: Client) => Promise<void>) => {
    const { createNswapMcpServer } = await import("../../src/mcp/server");
    const server = createNswapMcpServer(undefined, source, clientKey);
    const client = new Client({ name: "search-tracking-tests", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    try {
        await server.connect(serverTransport);
        await client.connect(clientTransport);
        await check(client);
    } finally {
        await client.close();
        await server.close();
    }
};

const failingSearchBackend: SearchBackend = async () => Response.json({ errors: [{ message: "Search is down" }] });

/** Opens `/?q=coffee beans` as the given reader would, recording the search the page runs. */
const openSearchPage = async (userAgent: string, referer?: string) => {
    const { fetchHomepageMetadata } = await import("../../src/server/homepage/utils");
    const { trackPageSearch } = await import("../../src/server/searchTracking");
    const { req } = createMocks<NextApiRequest, NextApiResponse>({
        method: "GET",
        headers: { "user-agent": userAgent, ...(referer ? { referer } : {}) },
    });
    return fetchHomepageMetadata("coffee beans", source, (result) => trackPageSearch(req, result));
};

export const searchTrackingChecks = {
    searchTrackingPage: async () => {
        const { PAGE_SEARCH_TOOL } = await import("../../src/server/searchTracking");
        await withSearchBackends(
            async (request) => {
                assert.equal(request.url, `${source}/api/graphql`);
                const body = (await request.json()) as { query: string };
                return Response.json({ data: searchPage(body.query.includes("relationTo: products") ? [product] : []) });
            },
            async (tracked) => {
                const page = await openSearchPage("Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)");
                assert(JSON.stringify(page.jsonLd).includes("Coffee beans"), "The page still shows its results");
                assert.equal(tracked.length, 1, "A chatbot reading the page for a person is searching");
                assert.deepEqual(tracked[0].metadata, {
                    source: "web",
                    tool: PAGE_SEARCH_TOOL,
                    query: "coffee beans",
                    resultCount: 1,
                });
                assert.match(tracked[0].distinctId, /^agent_[0-9a-f]{24}$/);
                await openSearchPage("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
                await openSearchPage("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)");
                assert.equal(tracked.length, 1, "Crawlers indexing the page are not searching");
                const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36";
                await openSearchPage(chrome);
                assert.equal(tracked.length, 2, "A person loading the page is searching");
                await openSearchPage(chrome, "https://nswap.io/search-demand?days=30");
                assert.equal(tracked.length, 2, "Checking a search listed on the search demand page adds no demand");
                await openSearchPage(chrome, "https://nswap.io/tribes/liberterra");
                assert.equal(tracked.length, 3, "A search opened from any other page counts");
            },
        );
        return withSearchBackends(failingSearchBackend, async (tracked) => {
            await openSearchPage("Mozilla/5.0 (compatible; Claude-User/1.0)");
            assert.equal(tracked.length, 0, "A search that failed everywhere is not one that found nothing");
        });
    },

    searchTrackingMcp: async () =>
        withSearchBackends(searchBackend, async (tracked) =>
            withMcpClient(async (client) => {
                const search = await client.callTool({
                    name: "search_entities",
                    arguments: { entity: "products", query: "Coffee  Beans" },
                });
                assert(!search.isError);
                const rag = await client.callTool({ name: "search_rag", arguments: { query: "who roasts coffee?" } });
                assert(!rag.isError);
                const nextPage = await client.callTool({
                    name: "search_entities",
                    arguments: { entity: "products", query: "Coffee  Beans", page: 2 },
                });
                assert(!nextPage.isError);

                assert.equal(tracked.length, 2, "A later page of the same search is not a new search");
                assert.deepEqual(tracked[0].metadata, {
                    source: "mcp",
                    tool: "search_entities",
                    query: "Coffee  Beans",
                    entity: "products",
                    resultCount: 2,
                });
                assert.deepEqual(tracked[1].metadata, {
                    source: "mcp",
                    tool: "search_rag",
                    query: "who roasts coffee?",
                    resultCount: 3,
                });
                tracked.forEach((event) => {
                    assert.equal(event.type, "search");
                    assert.match(event.distinctId, /^agent_[0-9a-f]{24}$/);
                    assert(!event.distinctId.includes(clientKey), "Only a hash of the caller leaves the gateway");
                });
                assert.equal(tracked[0].distinctId, tracked[1].distinctId, "One agent counts as one searcher");
            }),
        ),

    searchTrackingOutage: async () =>
        withSearchBackends(
            searchBackend,
            async (tracked) =>
                withMcpClient(async (client) => {
                    const search = await client.callTool({
                        name: "search_entities",
                        arguments: { entity: "products", query: "coffee" },
                    });
                    assert(!search.isError, "A tracking outage never fails the search");
                    assert.match(JSON.stringify(search), /grinder/);
                    assert.equal(tracked.length, 1);
                }),
            503,
        ),

    searchTrackingApi: async () =>
        withSearchBackends(
            async (request) => {
                assert.equal(request.url, `${source}/api/graphql`);
                const body = (await request.json()) as { query: string };
                return Response.json({ data: searchPage(body.query.includes("relationTo: products") ? [product] : []) });
            },
            async (tracked) => {
                const { default: handler } = await import("../../src/pages/api/search");
                const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
                    method: "GET",
                    query: { q: "coffee beans", serverUrl: source },
                });
                await handler(req, res);
                assert.equal(res.statusCode, 200);
                assert.equal(tracked.length, 1);
                assert.deepEqual(tracked[0].metadata, {
                    source: "api",
                    tool: "GET /api/search",
                    query: "coffee beans",
                    resultCount: 1,
                });
                assert.match(tracked[0].distinctId, /^agent_[0-9a-f]{24}$/);
            },
        ),

    searchTrackingTribe: async () =>
        withSearchBackends(
            async () => assert.fail("Tribe search results are given directly"),
            async (tracked) => {
                const { trackTribeSearch } = await import("../../src/server/searchTracking");
                const event = { source: "a2a", tool: "tribe-search", clientKey } as const;
                const tribe = { name: "Liberterra" };
                const listing = { docs: [], totalDocs: 7 };
                await trackTribeSearch({ input: { entity: "companies", page: 1 }, tribe, listing }, event);
                await trackTribeSearch({ input: { entity: "jobs", page: 1, q: "welder" }, tribe, listing }, event);
                await trackTribeSearch({ input: { entity: "jobs", page: 2, q: "welder" }, tribe, listing }, event);
                assert.deepEqual(
                    tracked.map((item) => item.metadata),
                    [
                        { source: "a2a", tool: "tribe-search", query: "Liberterra", tribe: "Liberterra", entity: "companies", resultCount: 7 },
                        { source: "a2a", tool: "tribe-search", query: "welder", tribe: "Liberterra", entity: "jobs", resultCount: 7 },
                    ],
                    "Browsing a tribe records its name, a text search its text, and only the first page counts",
                );
            },
        ),

    searchTrackingCounts: async () => {
        const { countSearchResults, searchFailedEverywhere } = await import("../../src/server/searchTracking");
        const listing = [{ type: "text", text: JSON.stringify({ docs: [], totalDocs: 55 }) }];
        assert.equal(countSearchResults(listing), 55, "A backend tool's JSON text answer");
        assert.equal(countSearchResults([{ type: "text", text: "Backend failed" }]), 0, "Plain text holds no results");
        const fanOut = [
            { serverUrl: source, result: { docs: [{ id: "a" }, { id: "b" }] } },
            { serverUrl: ownBackend, error: "Unreachable" },
        ];
        assert.equal(countSearchResults(fanOut), 2);
        assert.equal(searchFailedEverywhere(fanOut), false);
        assert.equal(searchFailedEverywhere([{ serverUrl: source, error: "Unreachable" }]), true);
        assert.equal(searchFailedEverywhere([]), false);
        return true;
    },
};
