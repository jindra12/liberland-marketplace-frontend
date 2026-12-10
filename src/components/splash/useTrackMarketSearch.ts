import * as React from "react";

import { useAnalytics } from "use-analytics";

import { MARKET_SEARCH_PARAM } from "../../marketSearch/constants";
import type { ActiveTribe } from "../tribeContext/types";

import type { MarketSearchSection } from "./types";

/**
 * Whether this is the search in the address the tab loaded. The server recorded that one when it built the page,
 * `/?q=` or a tribe homepage's `?q=`, so the browser leaves it out.
 */
const isLoadedSearch = (term: string) => {
    const [navigation] = performance.getEntriesByType("navigation");
    if (!navigation) {
        return false;
    }
    const loaded = new URL(navigation.name);
    return (
        loaded.pathname === window.location.pathname &&
        (loaded.searchParams.get(MARKET_SEARCH_PARAM) ?? "").trim() === term.trim()
    );
};

/**
 * Records each search once its results are in, for the admin search demand report. A search with a failed category
 * is not recorded: an error is not the same as finding nothing.
 */
export const useTrackMarketSearch = (term: string, tribe: ActiveTribe | undefined, sections: MarketSearchSection[]) => {
    const analytics = useAnalytics();
    const trackedSearch = React.useRef("");
    const searchKey = `${tribe?.id ?? ""}:${term}`;
    const isSettled = sections.every((section) => !section.isLoading);
    const hasFailed = sections.some((section) => section.error);
    const resultCount = sections.reduce((total, section) => total + section.count, 0);

    React.useEffect(() => {
        if (!isSettled || hasFailed || trackedSearch.current === searchKey) {
            return;
        }
        trackedSearch.current = searchKey;
        if (isLoadedSearch(term)) {
            return;
        }
        analytics.track("search", {
            query: term,
            source: "web",
            tool: "market_search",
            resultCount,
            ...(tribe ? { tribe: tribe.name } : {}),
        });
    }, [analytics, hasFailed, isSettled, resultCount, searchKey, term, tribe]);
};
