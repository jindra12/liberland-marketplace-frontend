import type { Options } from "normalize-url";

export const MAX_REQUEST_BYTES = 256 * 1024;
export const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
/** Kept from one backend answer; the marketplace's own limits are 100 records, 100 characters and 50,000 characters. */
export const MAX_BACKEND_LIST_LENGTH = 1000;
export const MAX_BACKEND_NAME_LENGTH = 500;
export const MAX_BACKEND_TEXT_LENGTH = 100_000;
export const MAX_TOOL_INPUT_ELEMENTS = 2000;
/** Messages in one MCP batch; each counts as a request. */
export const MAX_BATCH_MESSAGES = 20;
/** Characters of backend answers that one MCP request may collect, over all its tool calls and backends. */
export const MAX_COLLECTED_CHARACTERS = 16_000_000;
export const BACKEND_TIMEOUT_MS = 15000;
export const REQUEST_TIMEOUT_MS = 30000;
export const REQUEST_BODY_TIMEOUT_MS = 10000;
export const MAX_ACTIVE_REQUESTS = 16;
/** One client, or one wider IPv6 network, may hold at most half of the active requests. */
export const MAX_ACTIVE_REQUESTS_PER_CLIENT = 8;
export const MAX_BACKEND_URL_LENGTH = 2048;
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_SESSIONS = 256;
export const MAX_SERVERS_PER_SESSION = 16;
export const MAX_DISCOVERY_SERVERS = 32;
export const MAX_DISCOVERY_DEPTH = 3;
export const DISCOVERY_CONCURRENCY = 4;
export const BACKEND_URL_NORMALIZATION_OPTIONS: Options = {
    stripWWW: false,
    stripAuthentication: false,
    stripHash: false,
    stripTextFragment: false,
    removeQueryParameters: [],
    sortQueryParameters: false,
};
export const GLOBAL_REQUESTS_PER_MINUTE = 1200;
export const CLIENT_REQUESTS_PER_MINUTE = 120;
export const CLIENT_RAG_SEARCHES_PER_HOUR = 40;
export const GLOBAL_RAG_SEARCHES_PER_HOUR = 400;
/** IPv6 clients of one /48 network share these, next to each client's own limit. */
export const NETWORK_REQUESTS_PER_MINUTE = 600;
export const NETWORK_RAG_SEARCHES_PER_HOUR = 200;
/** The last part of each global limit is kept for clients that have used little so far. */
export const RESERVED_REQUESTS_PER_MINUTE = 240;
export const RESERVED_RAG_SEARCHES_PER_HOUR = 80;
export const LIGHT_USE_REQUESTS_PER_MINUTE = 20;
export const LIGHT_USE_RAG_SEARCHES_PER_HOUR = 5;
/** Detail pages, tribe pages and page searches read a backend for every view; they have limits of their own. */
export const CLIENT_PAGES_PER_MINUTE = 300;
export const NETWORK_PAGES_PER_MINUTE = 1200;
export const GLOBAL_PAGES_PER_MINUTE = 3000;
export const RESERVED_PAGES_PER_MINUTE = 600;
export const LIGHT_USE_PAGES_PER_MINUTE = 60;
/** Solana calls of the payment page; one payment makes seven, and one more each time it is checked again. */
export const CLIENT_SOLANA_CALLS_PER_MINUTE = 120;
export const NETWORK_SOLANA_CALLS_PER_MINUTE = 600;
export const GLOBAL_SOLANA_CALLS_PER_MINUTE = 1200;
export const RESERVED_SOLANA_CALLS_PER_MINUTE = 240;
export const LIGHT_USE_SOLANA_CALLS_PER_MINUTE = 30;
export const MAX_ACTIVE_PAGES = 64;
export const MAX_ACTIVE_PAGES_PER_CLIENT = 16;
