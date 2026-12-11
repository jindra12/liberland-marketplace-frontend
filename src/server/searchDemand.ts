import type { ServerResponse } from "node:http";

import type { GetServerSideProps } from "next";

import type { PublicPageItem } from "../aiDiscovery/types";
import {
    SEARCH_DEMAND_DAY_OPTIONS,
    SEARCH_DEMAND_DESCRIPTION,
    SEARCH_DEMAND_TITLE,
} from "../components/SearchDemand/constants";
import type { SearchDemand, SearchDemandTerm } from "../components/SearchDemand/types";
import {
    buildSearchDemandApiUrl,
    buildTermSearchLink,
    fetchSearchDemand,
    formatCount,
    formatSearchSources,
    parseSearchDemandDays,
} from "../components/SearchDemand/utils";
import { routes } from "../routes";
import { SITE_URL } from "../siteUrl";

import { jsonLdPageResponse } from "./jsonLd/utils";
import type { CollectionPageProps } from "./types";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const toPublicItem = (term: SearchDemandTerm): PublicPageItem => ({
    name: term.term,
    description: `${term.matchesNow === 0 ? "Finds nothing now." : `Finds ${formatCount(term.matchesNow, "listing", "listings")} now.`} Searched ${formatCount(term.searches, "time", "times")} by ${formatCount(term.searchers, "person or agent", "people or agents")} (${formatSearchSources(term.sources)}), last on ${term.lastSearchedOn}; found nothing ${formatCount(term.noResultSearches, "time", "times")}.`,
    url: `${SITE_URL}${buildTermSearchLink(term.term)}`,
});

const summarize = (report: SearchDemand) =>
    `Last ${report.days} days: ${formatCount(report.overview.searches, "search", "searches")} by ${formatCount(report.overview.searchers, "person or agent", "people or agents")}, ${report.overview.noResultSearches} of them found nothing; ${formatCount(report.unmatched.length, "search still finds", "searches still find")} nothing.`;

/** The page as text, JSON-LD and markdown, for readers that never run its JavaScript. */
export const buildSearchDemandMetadata = (days: number, report: SearchDemand | null): CollectionPageProps => {
    const canonicalPath = routes.searchDemand.route;
    const description = `${SEARCH_DEMAND_DESCRIPTION} ${report ? summarize(report) : "The report could not be loaded right now."}`;
    return {
        title: `${SEARCH_DEMAND_TITLE} | NSwap`,
        description,
        canonicalPath,
        jsonLd: [
            {
                "@type": "Dataset",
                name: "NSwap search demand",
                description,
                url: `${SITE_URL}${canonicalPath}`,
                isAccessibleForFree: true,
                ...(report && {
                    dateModified: report.generatedAt,
                    temporalCoverage: `${new Date(Date.parse(report.generatedAt) - days * DAY_IN_MS).toISOString()}/${report.generatedAt}`,
                }),
                distribution: [
                    { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: buildSearchDemandApiUrl(days) },
                ],
            },
        ],
        extraMetaTags: [],
        extraLinks: [],
        content: {
            title: SEARCH_DEMAND_TITLE,
            description,
            items: [],
            sections: report
                ? [
                      { title: "Unmatched: searches that find nothing now", items: report.unmatched.map(toPublicItem) },
                      { title: "Most searched", items: report.searches.map(toPublicItem) },
                  ]
                : [],
            links: [
                ...SEARCH_DEMAND_DAY_OPTIONS.filter((option) => option !== days).map((option) => ({
                    name: `Last ${option} days`,
                    url: `${SITE_URL}${canonicalPath}?days=${option}`,
                })),
                // Names its own format, so the markdown view links the JSON as it is.
                { name: "Data as JSON", url: `${buildSearchDemandApiUrl(days)}&format=json` },
            ],
        },
    };
};

/** The page still renders when the backend is down, as a temporary outage the browser view retries. */
const loadSearchDemand = async (days: number, response: ServerResponse): Promise<SearchDemand | null> => {
    try {
        return await fetchSearchDemand(days);
    } catch (error) {
        console.error("Search demand could not be loaded.", error);
        response.statusCode = 503;
        return null;
    }
};

export const getSearchDemandPageProps: GetServerSideProps<CollectionPageProps> = async (context) => {
    const days = parseSearchDemandDays(context.query.days);
    return jsonLdPageResponse(
        buildSearchDemandMetadata(days, await loadSearchDemand(days, context.res)),
        context.query,
        context.res,
        context.req.headers.accept,
    );
};
