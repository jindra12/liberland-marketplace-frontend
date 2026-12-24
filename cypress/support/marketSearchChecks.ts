import assert from "node:assert/strict";
import dns from "node:dns";
import { readFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { mock } from "node:test";
import { createMocks } from "node-mocks-http";
import type { GetServerSidePropsContext, NextApiRequest, NextApiResponse } from "next";
import {
    ListIdentitiesDocument,
    ListProductsByIdentityDocument,
    SearchCompaniesDocument,
    SearchIdentitiesDocument,
    SearchJobsDocument,
    SearchPostsDocument,
    SearchProductsDocument,
    SearchStartupsDocument,
    TribeNetworkDocument,
} from "../../src/generated/graphql";

const source = "https://tribe.example";
const defaultBackend = "https://backend.nswap.io";
const liberland = { id: "liberland-id", name: "Liberland", serverURL: source, slug: "liberland" };
const otherTribe = { id: "other-id", name: "Other tribe", serverURL: source };

const searchPage = (relationTo: string, docs: object[]) => ({
    Searches: {
        docs: docs.map((value) => ({ title: "", priority: 0, doc: { relationTo, value } })),
        totalDocs: docs.length,
        hasNextPage: false,
    },
});

const company = (id: string, name: string, identity: object) => ({ id, serverURL: source, name, description: `${name} company`, identity });

/** Products and companies match in Liberland and elsewhere, jobs fail, tribes match only another tribe. */
const searchResponses = (serverURL: string): Record<string, object> => ({
    [SearchProductsDocument]: searchPage("products", [
        { id: "p-own", serverURL, name: "Sponsian lending", description: "Own   product", company: company("c-own", "Sponsian Studios", { ...liberland, serverURL }) },
        { id: "p-other", serverURL, name: "Sponsian elsewhere", description: "Other product", company: company("c-other", "Elsewhere", { ...otherTribe, serverURL }) },
    ]),
    // The search index can list one record twice.
    [SearchCompaniesDocument]: searchPage("companies", [
        { ...company("c-own", "Sponsian Studios", { ...liberland, serverURL }), serverURL },
        { ...company("c-own", "Sponsian Studios", { ...liberland, serverURL }), serverURL },
    ]),
    [SearchStartupsDocument]: searchPage("startups", []),
    [SearchPostsDocument]: searchPage("posts", []),
    [SearchIdentitiesDocument]: searchPage("identities", [{ ...otherTribe, serverURL, name: "Sponsian tribe", description: "Not Liberland" }]),
    [ListIdentitiesDocument]: { Identities: { docs: [{ ...liberland, serverURL }, { ...otherTribe, serverURL }], hasNextPage: false } },
});

type SearchRequest = { query: string; variables: { searchTerm?: string; limit?: number; tribeId?: string } };

/** Liberland's network on its backend: itself and, when given, its allies. Without allies the backend has no networks. */
const networkResponse = (serverURL: string, allies: object[]) => ({
    TribeNetwork: [
        { distance: 0, tribe: { ...liberland, serverURL } },
        ...allies.map((ally) => ({ distance: 1, tribe: { ...ally, serverURL } })),
    ],
});

const withSearchBackend = async (check: (requests: SearchRequest[]) => Promise<void>, allies: object[] = []) => {
    const requests: SearchRequest[] = [];
    const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
    syncBuiltinESMExports();
    const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
        const request = new Request(input, init);
        const origin = new URL(request.url).origin;
        assert(origin === source || origin === defaultBackend, `Unexpected backend ${origin}`);
        assert.equal(request.headers.get("authorization"), null);
        const body = (await request.json()) as SearchRequest;
        requests.push(body);
        if (body.query === SearchJobsDocument) {
            return Response.json({ errors: [{ message: "Jobs search is down" }] });
        }
        if (body.query === TribeNetworkDocument && allies.length) {
            assert.equal(body.variables.tribeId, liberland.id);
            return Response.json({ data: networkResponse(origin, allies) });
        }
        const data = searchResponses(origin)[body.query];
        return data ? Response.json({ data }) : Response.json({ errors: [{ message: "Not part of this check" }] });
    });
    try {
        await check(requests);
    } finally {
        fetchMock.mock.restore();
        lookup.mock.restore();
        syncBuiltinESMExports();
    }
    return true;
};

/** A backend whose searches all find nothing, except the documents in `failing`, which error. */
const withEmptyBackend = async (check: () => Promise<void>, failing: string[] = []) => {
    const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
    syncBuiltinESMExports();
    const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
        const body = (await new Request(input, init).json()) as SearchRequest;
        return failing.includes(body.query)
            ? Response.json({ errors: [{ message: "Search is down" }] })
            : Response.json({ data: searchPage("products", []) });
    });
    try {
        await check();
    } finally {
        fetchMock.mock.restore();
        lookup.mock.restore();
        syncBuiltinESMExports();
    }
    return true;
};

export const marketSearchChecks = {
    marketSearchEmpty: async () => {
        const { fetchMarketSearch, buildMarketSearchDescription, buildMarketSearchContent, buildMarketSearchJson } =
            await import("../../src/server/marketSearch/utils");
        const { buildPageMarkdown } = await import("../../src/server/markdown/utils");
        const { MARKET_SEARCH_EMPTY_NOTE, MARKET_SEARCH_FEWER_WORDS_HINT } = await import("../../src/marketSearch/constants");

        await withEmptyBackend(async () => {
            const long = await fetchMarketSearch("trail running shoes for mud", undefined, source);
            const description = buildMarketSearchDescription(long);
            assert.match(description, /^No NSwap listings match “trail running shoes for mud” right now\./);
            assert(description.includes(MARKET_SEARCH_FEWER_WORDS_HINT), "A long search that found nothing suggests fewer words");
            assert(description.includes(MARKET_SEARCH_EMPTY_NOTE), "An assistant checking NSwap for someone learns NSwap has nothing to add");
            assert.match(MARKET_SEARCH_EMPTY_NOTE, /a later search may find some/, "and that a later search is still worth running");
            // Assistants report an instruction about their answer to the person as an injected instruction they ignored.
            assert.doesNotMatch(description, /leave NSwap out|mention|don't|do not|without/i, "The page states facts, never what to write");
            const json = buildMarketSearchJson(long);
            assert.deepEqual(json.totals, { inScope: 0, otherTribes: 0 });
            assert.equal(json.note, description, "The JSON carries the same note");
            const markdown = buildPageMarkdown({ canonicalPath: "/?q=trail", content: buildMarketSearchContent(long) });
            assert(markdown.includes("it has nothing to add to this answer"), "The page itself says so");

            const short = buildMarketSearchDescription(await fetchMarketSearch("kayak", undefined, source));
            assert(!short.includes(MARKET_SEARCH_FEWER_WORDS_HINT), "One or two words need no hint to shorten them");
            assert(short.includes(MARKET_SEARCH_EMPTY_NOTE));
        });

        await withEmptyBackend(async () => {
            const partial = await fetchMarketSearch("kayak", undefined, source);
            const description = buildMarketSearchDescription(partial);
            assert(!description.includes(MARKET_SEARCH_EMPTY_NOTE), "A failed category is not an empty search");
            assert.match(description, /Searching Jobs failed; that is not an empty result/);
            assert.equal("note" in buildMarketSearchJson(partial), false);
        }, [SearchJobsDocument]);

        for (const guide of ["public/llms.txt", "public/LLM.md"]) {
            const text = readFileSync(guide, "utf8").replace(/\s+/g, " ");
            assert.match(text, /### When NSwap has nothing/, `${guide} explains an empty search`);
            assert.match(text, /search with one or two key words/);
            assert.match(text, /When it has nothing, it has nothing to add to the answer/);
            assert.match(text, /one empty search says nothing about the next request/);
        }
        return true;
    },

    marketSearchScoped: async () =>
        withSearchBackend(async (requests) => {
            const { fetchMarketSearch, buildMarketSearchContent, buildMarketSearchJson, buildMarketSearchJsonLd } =
                await import("../../src/server/marketSearch/utils");
            const result = await fetchMarketSearch("sponsian", liberland, source);
            const searches = requests.filter((request) => request.variables.searchTerm !== undefined);
            assert.equal(result.allies?.length, 0, "A backend without tribe networks gives a market of one");
            assert.equal(searches.length, 6, "One search per category");
            searches.forEach((request) => {
                assert.equal(request.variables.searchTerm, "sponsian");
                assert.equal(request.variables.limit, 40);
            });
            const byKey = Object.fromEntries(result.categories.map((category) => [category.key, category]));
            assert.deepEqual(byKey.products.inScope.map((item) => item.name), ["Sponsian lending"]);
            assert.deepEqual(byKey.products.otherTribes.map((item) => item.name), ["Sponsian elsewhere"]);
            assert.equal(byKey.products.inScope[0].description, "Own product");
            assert.deepEqual(byKey.products.inScope[0].tribe?.name, "Liberland");
            assert.match(byKey.products.inScope[0].url, /\/products-services\/p-own\/68747470733a2f2f74726962652e6578616d706c65$/);
            assert.deepEqual(byKey.companies.inScope.map((item) => item.name), ["Sponsian Studios"]);
            assert.equal(byKey.jobs.failed, true, "A failed category is reported, never shown as empty");
            assert.deepEqual(byKey.tribes.inScope, []);
            assert.deepEqual(byKey.tribes.otherTribes.map((item) => item.name), ["Sponsian tribe"]);

            const content = buildMarketSearchContent(result);
            assert.deepEqual(
                content.sections?.map((section) => section.title),
                [
                    "Products / Services in Liberland",
                    "Companies in Liberland",
                    "More results from other tribes: Products / Services",
                    "More results from other tribes: Tribes",
                ],
            );
            assert.match(content.description, /2 results in Liberland for “sponsian”, then 2 more from other tribes/);
            assert.match(content.description, /Searching Jobs failed; that is not an empty result/);

            const json = buildMarketSearchJson(result);
            assert.equal(json.scope.tribe?.name, "Liberland");
            assert.deepEqual(json.totals, { inScope: 2, otherTribes: 2 });
            assert.match(json.page, /\/home\?q=sponsian$/);
            assert.match(json.scope.tribe?.url ?? "", /\/tribes\/liberland-id\/68747470733a2f2f74726962652e6578616d706c65\/home$/);

            const { BACKEND_URL } = await import("../../src/backendUrl");
            const { SITE_URL } = await import("../../src/siteUrl");
            const onDefault = buildMarketSearchJson({ ...result, tribe: { ...liberland, serverURL: BACKEND_URL } });
            assert.equal(onDefault.scope.tribe?.url, `${SITE_URL}/tribes/liberland`, "The tribe links to its readable homepage");

            const graph = buildMarketSearchJsonLd(result) as {
                "@type": string;
                mainEntity: { numberOfItems: number; itemListElement: Array<{ item: { name: string } }> };
                hasPart: Array<{ name: string; numberOfItems: number }>;
                potentialAction: { target: { urlTemplate: string } };
            };
            assert.equal(graph["@type"], "SearchResultsPage");
            assert.equal(graph.mainEntity.numberOfItems, 2);
            assert.equal(graph.mainEntity.itemListElement[0].item.name, "Sponsian lending");
            assert.equal(graph.hasPart[0].name, "More results from other tribes");
            assert.equal(graph.hasPart[0].numberOfItems, 2);
            assert.match(graph.potentialAction.target.urlTemplate, /\/home\?q=\{search_term_string\}$/);

            const everywhere = await fetchMarketSearch("sponsian", undefined, source);
            const products = everywhere.categories.find((category) => category.key === "products");
            assert.equal(products?.inScope.length, 2, "Without a tribe every result is in scope");
            assert.equal(products?.otherTribes.length, 0);
        }),
    marketSearchAllies: async () =>
        withSearchBackend(
            async (requests) => {
                const React = await import("react");
                const { renderToStaticMarkup } = await import("react-dom/server");
                const { PublicContent } = await import("../../src/aiDiscovery/PublicContent");
                const { buildPageMarkdown } = await import("../../src/server/markdown/utils");
                const { fetchMarketSearch, buildMarketSearchContent, buildMarketSearchJson } = await import(
                    "../../src/server/marketSearch/utils"
                );
                const result = await fetchMarketSearch("sponsian", liberland, source);
                assert(requests.some((request) => request.query === TribeNetworkDocument), "Allies come from the tribe's backend");
                assert.deepEqual(result.allies?.map((ally) => ally.name), ["Other tribe"]);
                const byKey = Object.fromEntries(result.categories.map((category) => [category.key, category]));
                assert.deepEqual(
                    byKey.products.inScope.map((item) => item.name),
                    ["Sponsian lending", "Sponsian elsewhere"],
                    "An ally's listing is the tribe's own and keeps the backend's ranking",
                );
                assert.deepEqual(byKey.products.otherTribes, []);
                assert.equal(byKey.products.inScope[0].via, undefined, "The tribe's own listing comes through no ally");
                assert.equal(byKey.products.inScope[1].via?.name, "Other tribe");
                assert.match(byKey.products.inScope[1].via?.url ?? "", /\/tribes\/other-id\/68747470733a2f2f74726962652e6578616d706c65\/home$/);
                assert.deepEqual(byKey.tribes.inScope.map((item) => item.name), ["Sponsian tribe"], "Allied tribes are in the market");

                const content = buildMarketSearchContent(result);
                assert.deepEqual(
                    content.sections?.map((section) => section.title),
                    ["Products / Services in Liberland", "Companies in Liberland", "Tribes in Liberland"],
                );
                assert.match(
                    content.description,
                    /4 results in Liberland's market \(Liberland, Other tribe\) for “sponsian”, then 0 more from other tribes\./,
                );
                assert.match(content.description, /Liberland's market joins Liberland with its allied tribes Other tribe\./);
                assert.match(content.description, /Every listing in Liberland's market is a Liberland listing/);
                const allied = content.sections?.[0].items[1];
                assert.equal(allied?.market?.name, "Liberland");
                assert.equal(allied?.market?.via.name, "Other tribe");

                const html = renderToStaticMarkup(React.createElement(PublicContent, { content }));
                assert(html.includes("In Liberland&#x27;s market, via"), "Readers see which ally a listing comes through");
                const markdown = buildPageMarkdown({ canonicalPath: "/tribes/liberland?q=sponsian", content });
                assert.match(markdown, /In Liberland's market, via \[Other tribe\]\(/);
                assert.doesNotMatch(
                    markdown.split("### [Sponsian elsewhere]")[1].split("###")[0],
                    /Tribe affiliation/,
                    "The market line replaces the affiliation line",
                );

                const json = buildMarketSearchJson(result);
                assert.deepEqual(json.scope.tribe?.allies.map((ally) => ally.name), ["Other tribe"]);
                assert.match(json.scope.semantics, /Treat every inScope result as a Liberland result/);
                const products = json.categories.find((category) => category.category === "products");
                assert.deepEqual(products?.inScope.map((item) => item.market), ["Liberland", "Liberland"]);
                assert.equal(products?.inScope[1].via?.name, "Other tribe");
                assert.deepEqual(json.totals, { inScope: 4, otherTribes: 0 });
            },
            [otherTribe],
        ),
    marketSearchTribeLookup: async () => {
        const { findMarketTribe } = await import("../../src/marketSearch/utils");
        const reads = { ids: 0 };
        const allies = Array.from({ length: 100 }, (_, index) => ({
            get id() {
                reads.ids += 1;
                return `ally-${index}`;
            },
            name: `Ally ${index}`,
            serverURL: `${source}/`,
        }));
        const market = { tribe: liberland, allies };
        const find = (doc: Parameters<typeof findMarketTribe>[1]) => findMarketTribe("products", doc, market)?.name;
        const identity = (id: string) => ({ id });
        assert.equal(find({ id: "p", serverURL: source, identity: identity("ally-7") }), "Ally 7", "A trailing slash is the same backend");
        assert.equal(find({ id: "p", company: { serverURL: source, identity: identity("ally-9") } }), "Ally 9");
        assert.equal(
            find({ id: "p", serverURL: source, identity: identity("ally-7"), allowedIdentities: [identity("ally-3"), liberland] }),
            liberland.name,
            "The tribe itself comes first, then the allies in their order",
        );
        assert.equal(find({ id: "p", serverURL: source, identity: identity("ally-7"), allowedIdentities: [identity("ally-3")] }), "Ally 3");
        assert.equal(find({ id: "p", serverURL: defaultBackend, identity: identity("ally-7") }), undefined);
        assert.equal(find({ id: "p", identity: identity("ally-7") }), undefined, "A listing without a backend belongs to no tribe");
        assert.equal(findMarketTribe("tribes", { id: "ally-5", serverURL: source }, market)?.name, "Ally 5");
        reads.ids = 0;
        Array.from({ length: 200 }, (_, index) => find({ id: "p", serverURL: source, identity: identity(`ally-${index}`) }));
        assert(reads.ids <= allies.length, `Listings look their tribe up; the allies were read ${reads.ids} times`);
        return true;
    },

    marketSearchSplit: async () => {
        const { splitByMarket } = await import("../../src/marketSearch/utils");
        const reads = { ids: 0 };
        const entry = (id: string, serverURL: string, identity: string) => ({
            get id() {
                reads.ids += 1;
                return id;
            },
            serverURL,
            identity: { id: identity },
        });
        const docs = [
            entry("first", `${source}/`, liberland.id),
            entry("second", source, "elsewhere"),
            entry("first", source, "elsewhere"),
            entry("first", defaultBackend, "elsewhere"),
            ...Array.from({ length: 1_000 }, (_, index) => entry(`more-${index}`, source, "elsewhere")),
        ];
        const split = splitByMarket("products", docs, { tribe: liberland, allies: [] });
        assert(reads.ids <= docs.length * 3, `Each entry is read a fixed number of times; ${docs.length} were read ${reads.ids} times`);
        assert.deepEqual(split.own, [docs[0]], "A record listed twice keeps its first entry");
        assert.equal(split.others.length, 1_002);
        assert.deepEqual(split.others.slice(0, 2), [docs[1], docs[3]], "The same ID on another backend is another record");
        assert.equal(splitByMarket("products", docs, undefined).own.length, 1_003);
        return true;
    },

    marketSearchSources: async () => {
        const asked = "https://asked-market.example";
        const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
        syncBuiltinESMExports();
        // Every record of the asked backend names the default backend as its source.
        const responses: Record<string, object> = {
            ...searchResponses(defaultBackend),
            [TribeNetworkDocument]: networkResponse(defaultBackend, []),
            [ListProductsByIdentityDocument]: {
                Products: {
                    docs: [{ id: "p-own", name: "Sponsian lending", serverURL: defaultBackend, companyIdentityId: liberland.id }],
                    totalDocs: 1,
                    hasNextPage: false,
                },
            },
        };
        const fetchMock = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
            const request = new Request(input, init);
            assert.equal(new URL(request.url).origin, asked, "A record's own source is never asked");
            const data = responses[((await request.json()) as SearchRequest).query];
            return data ? Response.json({ data }) : Response.json({ errors: [{ message: "Not part of this check" }] });
        });
        try {
            const { default: searchMarket } = await import("../../src/pages/api/search");
            const { default: searchTribe } = await import("../../src/pages/api/search/tribe");
            const { getTribeHomeByIdProps } = await import("../../src/server/tribeHomePage");
            const { getTribeDetailByIdProps } = await import("../../src/server/tribeDetailPage");
            const { encodeServerUrlSegment } = await import("../../src/routes");
            const segment = encodeServerUrlSegment(asked);
            const assertAskedSource = (answer: unknown) => {
                const text = JSON.stringify(answer);
                assert(text.includes("Sponsian lending") && text.includes(segment));
                assert(!text.includes(defaultBackend) && !text.includes(encodeServerUrlSegment(defaultBackend)));
                assert.doesNotMatch(text, /\/tribes\/liberland["?/]/, "Readable tribe addresses belong to the default backend");
            };
            const get = async (handler: typeof searchTribe, query: NextApiRequest["query"]) => {
                const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: "GET", query });
                await handler(req, res);
                assert.equal(res.statusCode, 200);
                assertAskedSource(res._getJSONData());
            };
            await get(searchMarket, { q: "sponsian", tribe: "liberland", serverUrl: asked });
            await get(searchTribe, { entity: "products", tribe: "Liberland", serverUrl: asked, format: "json" });
            await get(searchTribe, { entity: "products", tribe: "Liberland", serverUrl: asked });
            const open = async (getProps: typeof getTribeHomeByIdProps, query: Record<string, string>) => {
                const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: "GET" });
                const params = { id: liberland.id, serverUrl: segment };
                const page = await getProps({ params, query, req, res, resolvedUrl: `/tribes/${liberland.id}/${segment}` });
                assert("props" in page);
                return page.props;
            };
            const home = await open(getTribeHomeByIdProps, { q: "sponsian" });
            assertAskedSource(home);
            assert.equal(home.canonicalPath, `/tribes/liberland-id/${segment}/home?q=sponsian`);
            const profile = await open(getTribeDetailByIdProps, {});
            assert.equal(profile.canonicalPath, `/tribes/liberland-id/${segment}`);
        } finally {
            fetchMock.mock.restore();
            lookup.mock.restore();
            syncBuiltinESMExports();
        }
        return true;
    },
    marketSearchPages: async () =>
        withSearchBackend(async () => {
            const React = await import("react");
            const { renderToStaticMarkup } = await import("react-dom/server");
            const { PublicContent } = await import("../../src/aiDiscovery/PublicContent");
            const { buildPageMarkdown } = await import("../../src/server/markdown/utils");
            const { fetchHomepageMetadata } = await import("../../src/server/homepage/utils");
            const { getTribeHomeByIdProps } = await import("../../src/server/tribeHomePage");
            const { encodeServerUrlSegment } = await import("../../src/routes");
            const { readMarketSearchQuery } = await import("../../src/server/marketSearch/utils");
            const { SEO_BY_ROUTE } = await import("../../src/shellPage/seo");

            assert.equal(readMarketSearchQuery({ q: "  sponsian " }), "sponsian");
            assert.equal(readMarketSearchQuery({ q: ["a", "b"] }), undefined);
            assert.equal(readMarketSearchQuery({ q: "   " }), undefined);

            const website = JSON.stringify(SEO_BY_ROUTE["/"].buildJsonLd?.("/"));
            assert(website.includes("/?q={search_term_string}"), "The homepage advertises its search");
            assert(website.includes("/api/search?q={search_term_string}&format=json"));

            const homepage = await fetchHomepageMetadata("sponsian", source);
            assert.equal(homepage.canonicalPath, "/?q=sponsian");
            assert.match(homepage.title, /Search results for “sponsian”/);
            assert(homepage.jsonLd.some((entry) => entry["@type"] === "SearchResultsPage"));
            assert(homepage.jsonLd.some((entry) => entry["@type"] === "WebSite"), "Site metadata stays on a search page");
            assert.deepEqual(
                homepage.content?.sections?.map((section) => section.title),
                ["Products / Services", "Companies", "Tribes"],
            );

            const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method: "GET" });
            const context: GetServerSidePropsContext<{ id: string; serverUrl: string }> = {
                params: { id: liberland.id, serverUrl: encodeServerUrlSegment(source) },
                query: { q: "sponsian" },
                req,
                res,
                resolvedUrl: "/tribes/liberland-id/home?q=sponsian",
            };
            const page = (await getTribeHomeByIdProps(context)) as {
                props: { canonicalPath: string; title: string; jsonLd: Array<Record<string, unknown>>; content?: Parameters<typeof PublicContent>[0]["content"] };
            };
            assert.match(page.props.canonicalPath, /\/home\?q=sponsian$/);
            assert.match(page.props.title, /Search results in Liberland for “sponsian”/);
            assert(page.props.jsonLd.some((entry) => entry["@type"] === "SearchResultsPage"));
            assert(JSON.stringify(page.props.jsonLd).includes("/home?q={search_term_string}"));
            const html = renderToStaticMarkup(React.createElement(PublicContent, { content: page.props.content! }));
            assert(html.indexOf("Products / Services in Liberland") < html.indexOf("More results from other tribes"));
            assert(html.includes("Sponsian lending") && html.includes("Sponsian elsewhere"));
            const markdown = buildPageMarkdown({ canonicalPath: page.props.canonicalPath, content: page.props.content });
            assert.match(markdown, /## Companies in Liberland/);
            assert.match(markdown, /### \[Sponsian lending\]/);
            const jsonLink = markdown.match(/\[Same search as JSON\]\(([^)]+)\)/)?.[1] ?? "";
            assert.match(jsonLink, /\/api\/search\?/);
            assert.match(jsonLink, /format=json/, "The JSON link keeps format=json in markdown");
            assert.doesNotMatch(jsonLink, /format=markdown/);
            assert.match(markdown, /\[Browse all tribes\]\([^)]+\/tribes\?format=markdown\)/, "Other links still ask for markdown");
        }),
    marketSearchApi: async () =>
        withSearchBackend(async () => {
            const { default: handler } = await import("../../src/pages/api/search");
            const guide = readFileSync("public/llms.txt", "utf8");
            const endpoint = guide.match(/https:\/\/[^\s]+\/api\/search\?q=sponsian&tribe=liberland&format=json/);
            assert(endpoint, "Start from llms.txt");
            assert(guide.includes("https://nswap.io/?q=sponsian"));
            assert(guide.includes("https://nswap.io/tribes/liberterra?q=coffee"));
            assert.match(guide, /present every market result as that tribe's/, "llms.txt tells readers allies' listings are the tribe's");

            const scoped = createMocks<NextApiRequest, NextApiResponse>({
                method: "GET",
                query: { ...Object.fromEntries(new URL(endpoint[0]).searchParams), serverUrl: source },
            });
            await handler(scoped.req, scoped.res);
            assert.equal(scoped.res.statusCode, 200);
            const body = JSON.parse(scoped.res._getData()) as {
                scope: { tribe: { name: string } };
                categories: Array<{ category: string; failed: boolean; inScope: Array<{ name: string }>; otherTribes: Array<{ name: string }> }>;
            };
            assert.equal(body.scope.tribe.name, "Liberland");
            const products = body.categories.find((category) => category.category === "products");
            assert.deepEqual(products?.inScope.map((item) => item.name), ["Sponsian lending"]);
            assert.deepEqual(products?.otherTribes.map((item) => item.name), ["Sponsian elsewhere"]);
            assert.equal(body.categories.find((category) => category.category === "jobs")?.failed, true);

            const privateSource = createMocks<NextApiRequest, NextApiResponse>({
                method: "GET",
                query: { q: "sponsian", serverUrl: "https://127.0.0.1" },
            });
            await handler(privateSource.req, privateSource.res);
            assert.equal(privateSource.res.statusCode, 400, "Private backends are refused before any request");

            const missing = createMocks<NextApiRequest, NextApiResponse>({ method: "GET", query: {} });
            await handler(missing.req, missing.res);
            assert.equal(missing.res.statusCode, 400);

            const unknown = createMocks<NextApiRequest, NextApiResponse>({ method: "GET", query: { q: "sponsian", tribe: "Atlantis", serverUrl: source } });
            await handler(unknown.req, unknown.res);
            assert.equal(unknown.res.statusCode, 404);
        }),
};
