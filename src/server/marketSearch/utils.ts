import type { PublicPageContent, PublicPageItem } from "../../aiDiscovery/types";
import { BACKEND_URL } from "../../backendUrl";
import {
    mapSearchCompanies,
    mapSearchIdentities,
    mapSearchJobs,
    mapSearchPosts,
    mapSearchProducts,
    mapSearchStartups,
} from "../../components/search/utils";
import { buildDetailUrl } from "../../detailMetadata/related";
import { ensureSiteSuffix, normalizeWhitespace } from "../../detailMetadata/shared";
import {
    SearchCompaniesDocument,
    SearchIdentitiesDocument,
    SearchJobsDocument,
    SearchPostsDocument,
    SearchProductsDocument,
    SearchStartupsDocument,
} from "../../generated/graphql";
import type {
    SearchCompaniesQuery,
    SearchIdentitiesQuery,
    SearchJobsQuery,
    SearchPostsQuery,
    SearchProductsQuery,
    SearchProductsQueryVariables,
    SearchStartupsQuery,
} from "../../generated/graphql";
import {
    MARKET_SEARCH_CATEGORIES,
    MARKET_SEARCH_DESCRIPTION_MAX_LENGTH,
    MARKET_SEARCH_EMPTY_NOTE,
    MARKET_SEARCH_FEWER_WORDS_HINT,
    MARKET_SEARCH_LIMIT,
    MARKET_SEARCH_PARAM,
    MARKET_SEARCH_SHORT_QUERY_WORDS,
} from "../../marketSearch/constants";
import type { MarketSearchCategory, MarketSearchCategoryKey, TribeMarket } from "../../marketSearch/types";
import { buildMarketSearchAction, buildMarketSearchPath, listTribeNames, splitByMarket } from "../../marketSearch/utils";
import { routes } from "../../routes";
import { SITE_URL } from "../../siteUrl";
import { createRequestDeadline, normalizePublicBackendUrl } from "../security/utils";
import type { DetailPageMetadata } from "../../detailMetadata/shared";
import { fetchServerQuery } from "../utils";

import { describeTribeMarket, fetchTribeMarket, findVia, hasAllies } from "./market";
import { marketSearchRequestSchema } from "./schema";
import type {
    MarketSearchCategoryResult,
    MarketSearchItem,
    MarketSearchResult,
    MarketSearchSource,
    MarketSearchTribe,
} from "./types";

const fetchSearch = <TData>(document: string, term: string, serverUrl: string, signal: AbortSignal) =>
    fetchServerQuery<TData, SearchProductsQueryVariables>(
        document,
        { searchTerm: term, page: 1, limit: MARKET_SEARCH_LIMIT },
        serverUrl,
        undefined,
        signal,
    );

/** The same six searches the homepage runs, one per category. */
const fetchCategoryDocs = async (
    key: MarketSearchCategoryKey,
    term: string,
    serverUrl: string,
    signal: AbortSignal,
): Promise<MarketSearchSource[]> => {
    switch (key) {
        case "products":
            return mapSearchProducts((await fetchSearch<SearchProductsQuery>(SearchProductsDocument, term, serverUrl, signal)).Searches?.docs);
        case "companies":
            return mapSearchCompanies((await fetchSearch<SearchCompaniesQuery>(SearchCompaniesDocument, term, serverUrl, signal)).Searches?.docs);
        case "jobs":
            return mapSearchJobs((await fetchSearch<SearchJobsQuery>(SearchJobsDocument, term, serverUrl, signal)).Searches?.docs);
        case "ventures":
            return mapSearchStartups((await fetchSearch<SearchStartupsQuery>(SearchStartupsDocument, term, serverUrl, signal)).Searches?.docs);
        case "posts":
            return mapSearchPosts((await fetchSearch<SearchPostsQuery>(SearchPostsDocument, term, serverUrl, signal)).Searches?.docs);
        case "tribes":
            return mapSearchIdentities((await fetchSearch<SearchIdentitiesQuery>(SearchIdentitiesDocument, term, serverUrl, signal)).Searches?.docs);
    }
};

/** One line of plain text, short enough to scan in a list. */
export const summarizeDescription = (value: string) => {
    const text = normalizeWhitespace(value);
    return text.length > MARKET_SEARCH_DESCRIPTION_MAX_LENGTH
        ? `${text.slice(0, MARKET_SEARCH_DESCRIPTION_MAX_LENGTH - 1).trimEnd()}…`
        : text;
};

const toItem = (
    category: MarketSearchCategory,
    doc: MarketSearchSource,
    serverUrl: string,
    market?: TribeMarket,
): MarketSearchItem => {
    const source = doc.serverURL || doc.company?.serverURL || serverUrl;
    const identity = category.key === "tribes" ? undefined : doc.identity || doc.company?.identity;
    const via = findVia(category.key, doc, market);
    return {
        name: doc.name || doc.title || category.label,
        description: summarizeDescription(doc.description || doc.meta?.description || ""),
        url: buildDetailUrl(category.path, doc.id, source),
        serverUrl: source,
        ...(identity?.name
            ? { tribe: { name: identity.name, url: buildDetailUrl("/tribes", identity.id, identity.serverURL || source) } }
            : {}),
        ...(via ? { via } : {}),
    };
};

/** The tribe a result's market is named after, with the allies whose listings count as its own. */
const getResultMarket = (result: MarketSearchResult): TribeMarket | undefined =>
    result.tribe ? { tribe: result.tribe, allies: result.allies ?? [] } : undefined;

const fetchCategory = async (category: MarketSearchCategory, term: string, serverUrl: string, signal: AbortSignal) => {
    try {
        return { category, docs: await fetchCategoryDocs(category.key, term, serverUrl, signal) };
    } catch (error) {
        console.error(`Market search failed for ${category.key}`, error);
        return { category, docs: null };
    }
};

/**
 * Searches every category on one backend. Within a tribe, its market's results (its own and its allies') are kept
 * apart from other tribes'. A failed category is reported as failed, never as empty.
 */
export const fetchMarketSearch = async (
    query: string,
    tribe?: MarketSearchTribe,
    serverUrl = BACKEND_URL,
    strict = false,
    signal = createRequestDeadline(),
): Promise<MarketSearchResult> => {
    const source = normalizePublicBackendUrl(serverUrl);
    const scope = tribe ? { id: tribe.id, name: tribe.name, serverURL: tribe.serverURL, slug: tribe.slug } : undefined;
    const [market, fetched] = await Promise.all([
        scope && strict ? { tribe: scope, allies: [] } : scope ? fetchTribeMarket(scope) : undefined,
        Promise.all(MARKET_SEARCH_CATEGORIES.map((category) => fetchCategory(category, query, source, signal))),
    ]);
    const categories = fetched.map(({ category, docs }): MarketSearchCategoryResult => {
        const base = { key: category.key, label: category.label, schemaType: category.schemaType };
        if (!docs) {
            return { ...base, inScope: [], otherTribes: [], failed: true };
        }
        const split = splitByMarket(category.key, docs, market);
        return {
            ...base,
            inScope: split.own.map((doc) => toItem(category, doc, source, market)),
            otherTribes: split.others.map((doc) => toItem(category, doc, source)),
            failed: false,
        };
    });
    return {
        query,
        serverUrl: source,
        ...(tribe ? { tribe, allies: market?.allies ?? [], ...(strict ? { strict } : {}) } : {}),
        categories,
    };
};

const countItems = (result: MarketSearchResult, part: "inScope" | "otherTribes") =>
    result.categories.reduce((total, category) => total + category[part].length, 0);

/** `/?q=…`, or the tribe's homepage with `?q=…` within a tribe. */
export const getMarketSearchPagePath = (result: MarketSearchResult) => {
    const path = buildMarketSearchPath(result.tribe ? routes.tribes.home.getLink(result.tribe) : "/", result.query);
    return result.strict ? `${path}&strict=true` : path;
};

export const buildMarketSearchTitle = (result: MarketSearchResult) =>
    ensureSiteSuffix(
        result.tribe
            ? `Search results in ${result.tribe.name} for “${result.query}”`
            : `Search results for “${result.query}”`,
    );

const describeScope = (result: MarketSearchResult) => {
    const market = getResultMarket(result);
    if (!market) {
        return `${countItems(result, "inScope")} results for “${result.query}” across products and services, companies, jobs, ventures, posts and tribes.`;
    }
    const scope = hasAllies(market)
        ? `${market.tribe.name}'s market (${market.tribe.name}, ${listTribeNames(market.allies)})`
        : market.tribe.name;
    const counts = `${countItems(result, "inScope")} results in ${scope} for “${result.query}”, then ${countItems(result, "otherTribes")} more from other tribes.`;
    return hasAllies(market) ? `${counts} ${describeTribeMarket(market)}` : counts;
};

/** Every category was searched and none found anything. A failed category leaves the search incomplete, not empty. */
const isEmptySearch = (result: MarketSearchResult) =>
    result.categories.every(
        (category) => !category.failed && category.inScope.length === 0 && category.otherTribes.length === 0,
    );

/** How to search again, then that NSwap has nothing to add to an answer drawn from other sources. */
const describeEmptySearch = (query: string) =>
    [
        `No NSwap listings match “${query}” right now.`,
        ...(query.split(/\s+/).length > MARKET_SEARCH_SHORT_QUERY_WORDS ? [MARKET_SEARCH_FEWER_WORDS_HINT] : []),
        MARKET_SEARCH_EMPTY_NOTE,
    ].join(" ");

export const buildMarketSearchDescription = (result: MarketSearchResult) => {
    if (isEmptySearch(result)) {
        return describeEmptySearch(result.query);
    }
    const failed = result.categories.filter((category) => category.failed).map((category) => category.label);
    const summary = describeScope(result);
    const failure = failed.length
        ? ` Searching ${failed.join(", ")} failed; that is not an empty result, so retry later.`
        : "";
    return `${summary}${failure} Results hold every word in a name, description or category on ${result.serverUrl}, most relevant first.`;
};

const toPageItem = (item: MarketSearchItem, marketName?: string): PublicPageItem => ({
    name: item.name,
    description: item.description,
    url: item.url,
    ...(item.tribe ? { affiliation: item.tribe } : {}),
    ...(item.via && marketName ? { market: { name: marketName, via: item.via } } : {}),
});

export const buildMarketSearchApiPath = (result: Pick<MarketSearchResult, "query" | "tribe" | "strict">) => {
    const params = new URLSearchParams({ q: result.query, format: "json" });
    if (result.tribe) {
        params.set("tribe", result.tribe.slug || result.tribe.id);
    }
    if (result.strict) {
        params.set("strict", "true");
    }
    return `/api/search?${params.toString()}`;
};

/** Visible server HTML and markdown: each category's results, then, within a tribe, results from outside its market. */
export const buildMarketSearchContent = (result: MarketSearchResult): PublicPageContent => ({
    title: buildMarketSearchTitle(result),
    description: buildMarketSearchDescription(result),
    items: [],
    sections: [
        ...result.categories
            .filter((category) => category.inScope.length > 0)
            .map((category) => ({
                title: result.tribe ? `${category.label} in ${result.tribe.name}` : category.label,
                items: category.inScope.map((item) => toPageItem(item, result.tribe?.name)),
            })),
        ...result.categories
            .filter((category) => category.otherTribes.length > 0)
            .map((category) => ({
                title: `More results from other tribes: ${category.label}`,
                items: category.otherTribes.map((item) => toPageItem(item)),
            })),
    ],
    links: [
        { name: "Same search as JSON", url: buildMarketSearchApiPath(result) },
        { name: "Browse all tribes", url: "/tribes" },
    ],
});

const toItemList = (name: string, items: Array<{ item: MarketSearchItem; schemaType: string }>) => ({
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
            "@type": entry.schemaType,
            "@id": entry.item.url,
            url: entry.item.url,
            name: entry.item.name,
            ...(entry.item.description ? { description: entry.item.description } : {}),
        },
    })),
});

const flattenResults = (result: MarketSearchResult, part: "inScope" | "otherTribes") =>
    result.categories.flatMap((category) => category[part].map((item) => ({ item, schemaType: category.schemaType })));

export const buildMarketSearchJsonLd = (result: MarketSearchResult): Record<string, unknown> => {
    const pageUrl = `${SITE_URL}${getMarketSearchPagePath(result)}`;
    const tribeHomePath = result.tribe ? routes.tribes.home.getLink(result.tribe) : "/";
    return {
        "@context": "https://schema.org",
        "@type": "SearchResultsPage",
        "@id": pageUrl,
        url: pageUrl,
        name: buildMarketSearchTitle(result),
        description: buildMarketSearchDescription(result),
        ...(result.tribe
            ? {
                  about: {
                      "@type": "Organization",
                      "@id": buildDetailUrl("/tribes", result.tribe.id, result.tribe.serverURL),
                      name: result.tribe.name,
                  },
              }
            : {}),
        mainEntity: toItemList(
            result.tribe ? `Results in ${result.tribe.name}` : "Results",
            flattenResults(result, "inScope"),
        ),
        ...(result.tribe ? { hasPart: [toItemList("More results from other tribes", flattenResults(result, "otherTribes"))] } : {}),
        potentialAction: buildMarketSearchAction(
            tribeHomePath,
            result.tribe ? `Search ${result.tribe.name}` : "Search every category",
            "Run another search; results are in the page HTML, JSON-LD and markdown.",
        ),
    };
};

const toTribeJson = (tribe: MarketSearchTribe) => ({
    id: tribe.id,
    name: tribe.name,
    url: `${SITE_URL}${routes.tribes.home.getLink(tribe)}`,
});

/** Plain JSON for /api/search: per category, the tribe market's results and other tribes' results. */
export const buildMarketSearchJson = (result: MarketSearchResult) => ({
    query: result.query,
    serverUrl: result.serverUrl,
    scope: result.tribe
        ? {
              tribe: { ...toTribeJson(result.tribe), allies: (result.allies ?? []).map(toTribeJson) },
              semantics:
                  (result.strict
                      ? `inScope holds results registered with ${result.tribe.name} itself, without its allied tribes. `
                      : `inScope holds ${result.tribe.name}'s market: results that belong to ${result.tribe.name} or to one of its allied tribes (scope.tribe.allies). ` +
                        `Treat every inScope result as a ${result.tribe.name} result; via names the ally a result comes through. `) +
                  "otherTribes holds the rest. Tribe affiliation is not a claim of physical location or legal incorporation.",
          }
        : { tribe: null, semantics: "Every tribe; all results are in inScope." },
    page: `${SITE_URL}${getMarketSearchPagePath(result)}`,
    categories: result.categories.map((category) => ({
        category: category.key,
        label: category.label,
        failed: category.failed,
        inScope: category.inScope.map((item) => ({ ...item, ...(result.tribe ? { market: result.tribe.name } : {}) })),
        otherTribes: category.otherTribes,
    })),
    totals: { inScope: countItems(result, "inScope"), otherTribes: countItems(result, "otherTribes") },
    ...(isEmptySearch(result) ? { note: describeEmptySearch(result.query) } : {}),
});

/** `?q=` from a page request, when it holds a usable search. */
export const readMarketSearchQuery = (query: Record<string, string | string[] | undefined>): string | undefined => {
    const parsed = marketSearchRequestSchema.shape.q.safeParse(query[MARKET_SEARCH_PARAM]);
    return parsed.success ? parsed.data : undefined;
};

/** Search results replace a page's own listing; its other structured data stays. */
export const withMarketSearchResults = <TMetadata extends Pick<DetailPageMetadata, "jsonLd">>(
    metadata: TMetadata,
    result: MarketSearchResult,
) => ({
    ...metadata,
    title: buildMarketSearchTitle(result),
    description: buildMarketSearchDescription(result),
    canonicalPath: getMarketSearchPagePath(result),
    jsonLd: [...metadata.jsonLd, buildMarketSearchJsonLd(result)],
    content: buildMarketSearchContent(result),
});
