export const AI_DISCOVERY_HINT = "Without JavaScript, read the HTML listings, /llms.txt, or public search with format=json. The plain-text full guide is /LLM.txt; JSON-LD is also available.";

export const AI_DISCOVERY_GUIDES = [
    { path: "/llms.txt", name: "Marketplace search and navigation guide", type: "text/plain" },
    { path: "/LLM.txt", name: "Detailed guide for AI readers", type: "text/plain" },
];

/** One search across every category; the same results render at /?q= and, within a tribe, its homepage ?q=. */
export const AI_DISCOVERY_SEARCH_EXAMPLE = {
    path: "/api/search?q=coffee&format=json",
    name: "Search every category for coffee",
};

export const AI_DISCOVERY_EXAMPLES = [
    { entity: "companies", name: "Find companies in Liberland's market" },
    { entity: "products", name: "Find products and services in Liberland's market" },
    { entity: "jobs", name: "Find jobs in Liberland's market" },
];

/** Next's pathname for a tribe homepage, /tribes/<slug>, whose ?q= searches that tribe's market. */
export const TRIBE_HOME_PATHNAME = "/tribes/[id]";

/** The tribe homepage the guide names when the page itself is not one. */
export const AI_DISCOVERY_TRIBE_HOME_EXAMPLE = "/tribes/liberterra";

/** How a business owner, or their assistant, lists a business: the link drafts it from the website. */
export const AI_DISCOVERY_LIST_BUSINESS_EXAMPLE = {
    path: "/list?website=www.example.com",
    name: "List a business from its website",
};
