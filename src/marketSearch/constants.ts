/** URL parameter holding a homepage search, so back from a result returns to the same results. */
export const MARKET_SEARCH_PARAM = "q";

/**
 * Results per category. Each category is one query across backends, and a tribe's own results are picked
 * out of them, so this is kept high enough that other tribes' matches don't crowd them out.
 */
export const MARKET_SEARCH_LIMIT = 40;

export const MARKET_SEARCH_QUERY_MAX_LENGTH = 200;

/** Longest description kept per result in server-rendered pages and the JSON API. */
export const MARKET_SEARCH_DESCRIPTION_MAX_LENGTH = 300;

/** The categories one search covers, in the order results are shown. */
export const MARKET_SEARCH_CATEGORIES = [
    { key: "products", label: "Products / Services", path: "/products-services", schemaType: "Product" },
    { key: "companies", label: "Companies", path: "/companies", schemaType: "Organization" },
    { key: "jobs", label: "Jobs", path: "/jobs", schemaType: "JobPosting" },
    { key: "ventures", label: "Ventures", path: "/ventures", schemaType: "Project" },
    { key: "posts", label: "Posts", path: "/posts", schemaType: "Article" },
    { key: "tribes", label: "Tribes", path: "/tribes", schemaType: "Organization" },
] as const;

/** `search_term_string` is the placeholder name schema.org SearchAction readers expect. */
export const MARKET_SEARCH_TERM_PLACEHOLDER = "search_term_string";
