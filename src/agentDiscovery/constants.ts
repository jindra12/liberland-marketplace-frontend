export const MCP_IDENTITY = { name: "io.nswap/marketplace", version: "1.0.0" };

export const AGENT_DISCOVERY_LINKS = [
    { href: "/llms.txt", rel: "help", type: "text/plain" },
    { href: "/.well-known/api-catalog", rel: "api-catalog", type: "application/linkset+json" },
    { href: "/.well-known/ard.json", rel: "ard", type: "application/json" },
    { href: "/.well-known/ai-catalog.json", rel: "ai-catalog", type: "application/json" },
    { href: "/.well-known/mcp/server-card.json", rel: "mcp-server-card", type: "application/json" },
    { href: "/auth.txt", rel: "help", type: "text/plain" },
];

export const ROBOTS_DISALLOW_PATHS = [
    "/auth/callback",
    "/cart",
    "/order",
    "/profile",
    "/publish",
    "/jobs/edit/",
    "/companies/edit/",
    "/products-services/edit/",
    "/ventures/edit/",
    "/404",
];

/** A failed download of the WebMCP tool code is tried this many times in all before the page gives up. */
export const WEBMCP_LOAD_ATTEMPTS = 4;
/** Wait before the first retry; it doubles for each later one (0.5 s, 1 s, 2 s). */
export const WEBMCP_LOAD_RETRY_BASE_MS = 500;
