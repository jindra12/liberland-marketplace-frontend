export const MARKET_ACCORDION_POSTS_QUERY_LIMIT = 20;

/** Backends rank posts by likes and freshness together; see the backend's `calculateHotScore`. */
export const MARKET_ACCORDION_POSTS_SORT = "-hotScore";

export const MARKET_ACCORDION_POST_SLICES = [
    { key: "top", offset: 0, limit: 3, className: "MarketAccordion__postSection--top" },
    { key: "firstMiddle", offset: 3, limit: 3, className: "MarketAccordion__postSection--firstMiddle" },
    { key: "secondMiddle", offset: 6, limit: 2, className: "MarketAccordion__postSection--secondMiddle" },
    { key: "thirdMiddle", offset: 8, limit: 4, className: "MarketAccordion__postSection--thirdMiddle" },
    { key: "fourthMiddle", offset: 12, limit: 3, className: "MarketAccordion__postSection--fourthMiddle" },
] as const;

/** URL parameter holding the homepage search, so back from a result returns to the same results. */
export const MARKET_SEARCH_PARAM = "q";

/** Results per category; each category is its own query fanned out across backends. */
export const MARKET_SEARCH_LIMIT = 20;
