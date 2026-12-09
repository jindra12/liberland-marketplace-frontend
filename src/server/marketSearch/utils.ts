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
    MARKET_SEARCH_LIMIT,
    MARKET_SEARCH_PARAM,
} from "../../marketSearch/constants";
import type { MarketSearchCategory, MarketSearchCategoryKey } from "../../marketSearch/types";
import { buildMarketSearchAction, buildMarketSearchPath, splitByTribe } from "../../marketSearch/utils";
import { routes } from "../../routes";
import { SITE_URL } from "../../siteUrl";
import { normalizePublicBackendUrl } from "../security/utils";
import type { DetailPageMetadata } from "../../detailMetadata/shared";
import { fetchServerQuery } from "../utils";

import { marketSearchRequestSchema } from "./schema";
import type {
    MarketSearchCategoryResult,
    MarketSearchItem,
    MarketSearchResult,
    MarketSearchSource,
    MarketSearchTribe,
} from "./types";

const fetchSearch = <TData>(document: string, term: string, serverUrl: string) =>
    fetchServerQuery<TData, SearchProductsQueryVariables>(
        document,
        { searchTerm: term, page: 1, limit: MARKET_SEARCH_LIMIT },
        serverUrl,
    );

/** The same six searches the homepage runs, one per category. */
const fetchCategoryDocs = async (
    key: MarketSearchCategoryKey,
    term: string,
    serverUrl: string,
): Promise<MarketSearchSource[]> => {
    switch (key) {
        case "products":
            return mapSearchProducts((await fetchSearch<SearchProductsQuery>(SearchProductsDocument, term, serverUrl)).Searches?.docs);
        case "companies":
            return mapSearchCompanies((await fetchSearch<SearchCompaniesQuery>(SearchCompaniesDocument, term, serverUrl)).Searches?.docs);
        case "jobs":
            return mapSearchJobs((await fetchSearch<SearchJobsQuery>(SearchJobsDocument, term, serverUrl)).Searches?.docs);
        case "ventures":
            return mapSearchStartups((await fetchSearch<SearchStartupsQuery>(SearchStartupsDocument, term, serverUrl)).Searches?.docs);
        case "posts":
            return mapSearchPosts((await fetchSearch<SearchPostsQuery>(SearchPostsDocument, term, serverUrl)).Searches?.docs);
        case "tribes":
            return mapSearchIdentities((await fetchSearch<SearchIdentitiesQuery>(SearchIdentitiesDocument, term, serverUrl)).Searches?.docs);
    }
};

/** One line of plain text, short enough to scan in a list. */
export const summarizeDescription = (value: string) => {
    const text = normalizeWhitespace(value);
    return text.length > MARKET_SEARCH_DESCRIPTION_MAX_LENGTH
        ? `${text.slice(0, MARKET_SEARCH_DESCRIPTION_MAX_LENGTH - 1).trimEnd()}…`
        : text;
};

const toItem = (category: MarketSearchCategory, doc: MarketSearchSource, serverUrl: string): MarketSearchItem => {
    const source = doc.serverURL || doc.company?.serverURL || serverUrl;
    const identity = category.key === "tribes" ? undefined : doc.identity || doc.company?.identity;
    return {
        name: doc.name || doc.title || category.label,
        description: summarizeDescription(doc.description || doc.meta?.description || ""),
        url: buildDetailUrl(category.path, doc.id, source),
        serverUrl: source,
        ...(identity?.name
            ? { tribe: { name: identity.name, url: buildDetailUrl("/tribes", identity.id, identity.serverURL || source) } }
            : {}),
    };
};

/**
 * Searches every category on one backend. Within a tribe, its own results are kept apart from other tribes'.
 * A failed category is reported as failed, never as empty.
 */
export const fetchMarketSearch = async (
    query: string,
    tribe?: MarketSearchTribe,
    serverUrl = BACKEND_URL,
): Promise<MarketSearchResult> => {
    const source = normalizePublicBackendUrl(serverUrl);
    const scope = tribe ? { id: tribe.id, name: tribe.name, serverURL: tribe.serverURL, slug: tribe.slug } : undefined;
    const categories = await Promise.all(
        MARKET_SEARCH_CATEGORIES.map(async (category): Promise<MarketSearchCategoryResult> => {
            const base = { key: category.key, label: category.label, schemaType: category.schemaType };
            try {
                const split = splitByTribe(category.key, await fetchCategoryDocs(category.key, query, source), scope);
                return {
                    ...base,
                    inScope: split.own.map((doc) => toItem(category, doc, source)),
                    otherTribes: split.others.map((doc) => toItem(category, doc, source)),
                    failed: false,
                };
            } catch (error) {
                console.error(`Market search failed for ${category.key}`, error);
                return { ...base, inScope: [], otherTribes: [], failed: true };
            }
        }),
    );
    return { query, serverUrl: source, ...(tribe ? { tribe } : {}), categories };
};

const countItems = (result: MarketSearchResult, part: "inScope" | "otherTribes") =>
    result.categories.reduce((total, category) => total + category[part].length, 0);

/** `/?q=…`, or the tribe's homepage with `?q=…` within a tribe. */
export const getMarketSearchPagePath = (result: MarketSearchResult) =>
    buildMarketSearchPath(result.tribe ? routes.tribes.home.getLink(result.tribe) : "/", result.query);

export const buildMarketSearchTitle = (result: MarketSearchResult) =>
    ensureSiteSuffix(
        result.tribe
            ? `Search results in ${result.tribe.name} for “${result.query}”`
            : `Search results for “${result.query}”`,
    );

export const buildMarketSearchDescription = (result: MarketSearchResult) => {
    const inScope = countItems(result, "inScope");
    const failed = result.categories.filter((category) => category.failed).map((category) => category.label);
    const summary = result.tribe
        ? `${inScope} results in ${result.tribe.name} for “${result.query}”, then ${countItems(result, "otherTribes")} more from other tribes.`
        : `${inScope} results for “${result.query}” across products and services, companies, jobs, ventures, posts and tribes.`;
    const failure = failed.length
        ? ` Searching ${failed.join(", ")} failed; that is not an empty result, so retry later.`
        : "";
    return `${summary}${failure} Results match names and titles on ${result.serverUrl}.`;
};

const toPageItem = (item: MarketSearchItem): PublicPageItem => ({
    name: item.name,
    description: item.description,
    url: item.url,
    ...(item.tribe ? { affiliation: item.tribe } : {}),
});

export const buildMarketSearchApiPath = (result: Pick<MarketSearchResult, "query" | "tribe">) => {
    const params = new URLSearchParams({ q: result.query, format: "json" });
    if (result.tribe) {
        params.set("tribe", result.tribe.slug || result.tribe.id);
    }
    return `/api/search?${params.toString()}`;
};

/** Visible server HTML and markdown: each category's results, then other tribes' results within a tribe. */
export const buildMarketSearchContent = (result: MarketSearchResult): PublicPageContent => ({
    title: buildMarketSearchTitle(result),
    description: buildMarketSearchDescription(result),
    items: [],
    sections: [
        ...result.categories
            .filter((category) => category.inScope.length > 0)
            .map((category) => ({
                title: result.tribe ? `${category.label} in ${result.tribe.name}` : category.label,
                items: category.inScope.map(toPageItem),
            })),
        ...result.categories
            .filter((category) => category.otherTribes.length > 0)
            .map((category) => ({
                title: `More results from other tribes: ${category.label}`,
                items: category.otherTribes.map(toPageItem),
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

/** Plain JSON for /api/search: per category, the in-scope results and other tribes' results. */
export const buildMarketSearchJson = (result: MarketSearchResult) => ({
    query: result.query,
    serverUrl: result.serverUrl,
    scope: result.tribe
        ? {
              tribe: {
                  id: result.tribe.id,
                  name: result.tribe.name,
                  url: buildDetailUrl("/tribes", result.tribe.id, result.tribe.serverURL),
              },
              semantics:
                  "inScope holds results whose company or listing belongs to this tribe; otherTribes holds the rest. Tribe affiliation is not a claim of physical location or legal incorporation.",
          }
        : { tribe: null, semantics: "Every tribe; all results are in inScope." },
    page: `${SITE_URL}${getMarketSearchPagePath(result)}`,
    categories: result.categories.map((category) => ({
        category: category.key,
        label: category.label,
        failed: category.failed,
        inScope: category.inScope,
        otherTribes: category.otherTribes,
    })),
    totals: { inScope: countItems(result, "inScope"), otherTribes: countItems(result, "otherTribes") },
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
