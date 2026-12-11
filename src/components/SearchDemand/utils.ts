import { z } from "zod";

import { BACKEND_URL } from "../../backendUrl";
import { routes } from "../../routes";

import { DEFAULT_SEARCH_DEMAND_DAYS, SEARCH_DEMAND_DAY_OPTIONS, SEARCH_DEMAND_SOURCE_LABELS } from "./constants";
import type { SearchDemand } from "./types";

export const searchDemandTermSchema = z.object({
    term: z.string(),
    searches: z.number(),
    searchers: z.number(),
    noResultSearches: z.number(),
    lastSearchedOn: z.string(),
    sources: z.array(z.string()),
    matchesNow: z.number(),
});

export const searchDemandSchema = z.object({
    days: z.number(),
    generatedAt: z.string(),
    overview: z.object({
        distinctTerms: z.number(),
        noResultSearches: z.number(),
        searchers: z.number(),
        searches: z.number(),
    }),
    sources: z.array(z.object({ count: z.number(), source: z.string() })),
    searches: z.array(searchDemandTermSchema),
    unmatched: z.array(searchDemandTermSchema),
    hiddenSearches: z.number(),
});

/** The default backend's public report; every search on NSwap is recorded there. */
export const buildSearchDemandApiUrl = (days: number) =>
    `${BACKEND_URL}/api/analytics/search-demand/public?days=${days}`;

export const fetchSearchDemand = async (days: number): Promise<SearchDemand> => {
    const response = await fetch(buildSearchDemandApiUrl(days));
    if (!response.ok) {
        throw new Error(`Search demand could not be loaded (HTTP ${response.status}).`);
    }
    return searchDemandSchema.parse(await response.json());
};

export const parseSearchDemandDays = (value: string | string[] | null | undefined): number => {
    const parsed = Number(Array.isArray(value) ? value[0] : value);
    return SEARCH_DEMAND_DAY_OPTIONS.find((option) => option === parsed) ?? DEFAULT_SEARCH_DEMAND_DAYS;
};

export const buildTermSearchLink = (term: string) => `${routes.home.getLink()}?q=${encodeURIComponent(term)}`;

/** "1 listing", "3 listings". */
export const formatCount = (count: number, singular: string, plural: string) =>
    `${count} ${count === 1 ? singular : plural}`;

export const formatSearchSources = (sources: string[]) =>
    sources.map((source) => SEARCH_DEMAND_SOURCE_LABELS.get(source) ?? source).join(", ");
