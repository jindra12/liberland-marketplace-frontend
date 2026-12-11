import { createHash } from "node:crypto";
import type { IncomingMessage } from "node:http";

import { TrackAnalyticsEventDocument } from "../generated/graphql";
import type { TrackAnalyticsEventMutation, TrackAnalyticsEventMutationVariables } from "../generated/graphql";

import type { MarketSearchResult } from "./marketSearch/types";
import { routes } from "../routes";
import { getClientRateLimitKey } from "./security/rateLimits";
import { fetchServerQuery } from "./utils";

/** The backend's search event type and longest stored query. */
export const SEARCH_EVENT_TYPE = "search";
const SEARCH_QUERY_MAX_LENGTH = 200;
const SEARCH_TRACKING_TIMEOUT_MS = 1500;
/** The tool name of a search a page ran while the server built it. */
export const PAGE_SEARCH_TOOL = "search_page";
/** Search engines and AI crawlers index pages; nobody is searching. */
const CRAWLER_PATTERN = /bot|crawl|spider|slurp|facebookexternalhit/i;
/** A chatbot fetching a page for a person, such as ChatGPT-User or Claude-User, is that person searching. */
const PERSON_FETCHER_PATTERN = /-user\b/i;

export type ServerSearchEvent = {
    source: "web" | "mcp" | "api" | "a2a";
    /** The tool, endpoint or skill that ran the search. */
    tool: string;
    query: string;
    resultCount: number;
    entity?: string;
    tribe?: string;
    /** The caller's rate-limit key. Only its hash leaves the gateway, so one agent's repeated searches count as one searcher. */
    clientKey: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

type TextContent = { type: "text"; text: string };

const isTextContent = (value: unknown): value is TextContent =>
    isRecord(value) && value.type === "text" && typeof value.text === "string";

/** A backend MCP tool answers with text content holding JSON; a plain-text answer, such as an error, holds no results. */
const parseTextContent = (content: TextContent) => {
    try {
        return JSON.parse(content.text);
    } catch {
        return undefined;
    }
};

/** Counts results in a backend answer: a listing's total, a page of docs, RAG sources, or a fan-out across backends. */
export const countSearchResults = (value: unknown): number => {
    if (Array.isArray(value)) {
        const textContent = value.find(isTextContent);
        return textContent
            ? countSearchResults(parseTextContent(textContent))
            : value.reduce<number>((total, item) => total + countSearchResults(item), 0);
    }
    if (!isRecord(value)) {
        return 0;
    }
    if (typeof value.totalDocs === "number") {
        return value.totalDocs;
    }
    if (Array.isArray(value.docs)) {
        return value.docs.length;
    }
    if (Array.isArray(value.sources)) {
        return value.sources.length;
    }
    return countSearchResults(value.result);
};

/** Every backend in a fan-out failed: that is not an empty result, so the search is not recorded. */
export const searchFailedEverywhere = (value: unknown) =>
    Array.isArray(value) && value.length > 0 && value.every((item) => isRecord(item) && "error" in item && !("result" in item));

const toSearcherId = (clientKey: string) => `agent_${createHash("sha256").update(clientKey).digest("hex").slice(0, 24)}`;

/**
 * Records an agent or public API search on the marketplace's own backend, for the admin search demand report.
 * Tracking must never fail or stall the search, so errors are logged and the wait is short.
 */
export const trackServerSearch = async (event: ServerSearchEvent) => {
    const { clientKey, ...metadata } = event;
    try {
        await fetchServerQuery<TrackAnalyticsEventMutation, TrackAnalyticsEventMutationVariables>(
            TrackAnalyticsEventDocument,
            {
                input: {
                    type: SEARCH_EVENT_TYPE,
                    distinctId: toSearcherId(clientKey),
                    metadata: { ...metadata, query: metadata.query.slice(0, SEARCH_QUERY_MAX_LENGTH) },
                },
            },
            // The marketplace's own backend: the default server URL, read when the search runs.
            undefined,
            undefined,
            AbortSignal.timeout(SEARCH_TRACKING_TIMEOUT_MS),
        );
    } catch (error) {
        console.error("Search tracking failed", error);
    }
};

type TribeSearchResult = {
    input: { entity: string; page: number; q?: string };
    tribe: { name: string };
    listing: unknown;
};

/** A tribe search's first page: its text, or the tribe's name when the caller browses the tribe's market. */
export const trackTribeSearch = async (
    result: TribeSearchResult,
    event: Pick<ServerSearchEvent, "source" | "tool" | "clientKey">,
) => {
    if (result.input.page !== 1) {
        return;
    }
    await trackServerSearch({
        ...event,
        query: result.input.q || result.tribe.name,
        tribe: result.tribe.name,
        entity: result.input.entity,
        resultCount: countSearchResults(result.listing),
    });
};

export const isCrawlerRequest = (userAgent: string | undefined) =>
    Boolean(userAgent && CRAWLER_PATTERN.test(userAgent) && !PERSON_FETCHER_PATTERN.test(userAgent));

/** Results in every category: the tribe's market's and other tribes'. */
export const countMarketSearchResults = (result: MarketSearchResult) =>
    result.categories.reduce((total, category) => total + category.inScope.length + category.otherTribes.length, 0);

/**
 * Records a search a page ran while the server built it, `/?q=` or a tribe homepage's `?q=`. A chatbot reading the
 * page never runs its JavaScript, so this is the only record of its search; the browser skips the search it loaded
 * with, so a person is not counted twice. Crawlers and searches that failed in every category are not recorded.
 */
/**
 * A search opened from the search demand page checks a demand already counted; counting it again would let the page
 * inflate the demand it reports.
 */
export const isFromSearchDemandPage = (referer: string | undefined) =>
    referer !== undefined && URL.canParse(referer) && new URL(referer).pathname === routes.searchDemand.route;

export const trackPageSearch = async (request: IncomingMessage, result: MarketSearchResult) => {
    if (
        isCrawlerRequest(request.headers["user-agent"]) ||
        isFromSearchDemandPage(request.headers.referer) ||
        result.categories.every((category) => category.failed)
    ) {
        return;
    }
    await trackServerSearch({
        source: "web",
        tool: PAGE_SEARCH_TOOL,
        query: result.query,
        resultCount: countMarketSearchResults(result),
        ...(result.tribe ? { tribe: result.tribe.name } : {}),
        clientKey: getClientRateLimitKey(request),
    });
};
