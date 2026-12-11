import type { SearchDemand } from "../../src/components/SearchDemand/types";

const term = (name: string, matchesNow: number) => ({
    term: name,
    searches: 4,
    searchers: 3,
    noResultSearches: matchesNow === 0 ? 4 : 1,
    lastSearchedOn: "2026-12-10",
    sources: ["mcp", "web"],
    matchesNow,
});

export const searchDemandReport: SearchDemand = {
    days: 30,
    generatedAt: "2026-12-11T08:00:00.000Z",
    overview: { distinctTerms: 3, noResultSearches: 9, searchers: 7, searches: 12 },
    sources: [{ count: 12, source: "web" }],
    searches: [term("coffee", 3), term("yacht charter", 0), { ...term("tea", 1), searches: 1, searchers: 1 }],
    unmatched: [term("yacht charter", 0), term("goat cheese", 0)],
    hiddenSearches: 1,
};
