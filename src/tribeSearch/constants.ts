export const TRIBE_ENTITIES = ["companies", "products", "jobs"] as const;

export const TRIBE_COLLECTIONS = {
    companies: { path: "/companies", label: "Companies", type: "Organization" },
    products: { path: "/products-services", label: "Products and services", type: "Product" },
    jobs: { path: "/jobs", label: "Jobs", type: "JobPosting" },
};

/** What a tribe homepage lists for readers without JavaScript, shopping first. */
export const TRIBE_HOME_LISTING_ENTITIES = ["products", "companies", "jobs"] as const;

export const TRIBE_HOME_LISTING_LIMIT = 20;

/** The example search a tribe homepage spells out, so readers can see the URL pattern. */
export const TRIBE_HOME_SEARCH_EXAMPLE = "coffee";
