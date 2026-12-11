export const SEARCH_DEMAND_DAY_OPTIONS = [7, 30, 90] as const;
export const DEFAULT_SEARCH_DEMAND_DAYS = 30;
export const SEARCH_DEMAND_TITLE = "Search demand";
export const SEARCH_DEMAND_DESCRIPTION =
    "What people and AI agents search NSwap for, and which searches still find nothing. An unmatched search is an opening: list a product or service that answers it.";
export const SEARCH_DEMAND_SOURCE_LABELS = new Map([
    ["web", "Website"],
    ["mcp", "MCP agent"],
    ["api", "API"],
    ["a2a", "A2A agent"],
]);
