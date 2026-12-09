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
    { entity: "companies", name: "Find Liberland-affiliated companies" },
    { entity: "products", name: "Find Liberland-affiliated products and services" },
    { entity: "jobs", name: "Find jobs at Liberland-affiliated companies" },
];
