import * as React from "react";

import { useAnalytics } from "use-analytics";

import type { ActiveTribe } from "../tribeContext/types";

import type { MarketSearchSection } from "./types";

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
        analytics.track("search", {
            query: term,
            source: "web",
            tool: "market_search",
            resultCount,
            ...(tribe ? { tribe: tribe.name } : {}),
        });
    }, [analytics, hasFailed, isSettled, resultCount, searchKey, term, tribe]);
};
