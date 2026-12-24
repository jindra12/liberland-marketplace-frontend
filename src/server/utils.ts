import { withResponseSource } from "../components/query/provenanceUtils";
import { MAX_BACKEND_LIST_LENGTH, MAX_BACKEND_NAME_LENGTH, MAX_BACKEND_TEXT_LENGTH } from "./security/constants";
import { normalizePublicBackendUrl, publicBackendFetch } from "./security/utils";
import { BackendNotFoundError } from "./types";
import type { DetailRouteParams, FetchAdditionalDetailData, GraphQLServerResponse } from "./types";

export const fetchOptionalDetailData = async <TEntity, TExtra>(
    fetchAdditionalData: FetchAdditionalDetailData<TEntity, TExtra> | undefined,
    entity: TEntity,
    params: DetailRouteParams,
    serverUrl: string,
): Promise<TExtra | undefined> => {
    try {
        return await fetchAdditionalData?.(entity, params, serverUrl);
    } catch (error) {
        console.error("Optional detail metadata is unavailable", error);
        return undefined;
    }
};

const NAME_FIELDS = ["id", "name", "slug", "title"];

/** Reads a backend's answer, keeping no more records than were asked for and texts of a usable length. */
const parseAnswer = <TData>(body: string, requestedRecords?: number): GraphQLServerResponse<TData> =>
    JSON.parse(body, (key, value: unknown) => {
        if (Array.isArray(value)) {
            return value.slice(0, key === "docs" && requestedRecords ? requestedRecords : MAX_BACKEND_LIST_LENGTH);
        }
        return typeof value === "string"
            ? value.slice(0, NAME_FIELDS.includes(key) ? MAX_BACKEND_NAME_LENGTH : MAX_BACKEND_TEXT_LENGTH)
            : value;
    });

const getRequestedRecords = (variables: object | undefined): number | undefined =>
    variables && "limit" in variables && typeof variables.limit === "number" ? variables.limit : undefined;

export const fetchServerQuery = async <TData, TVariables extends object | undefined>(
    query: string,
    variables: TVariables,
    serverUrl = process.env.REACT_APP_BACKEND_URL,
    requestHeaders?: HeadersInit,
    signal?: AbortSignal,
): Promise<TData> => {
    if (!serverUrl) {
        throw new Error("REACT_APP_BACKEND_URL is required for server-side GraphQL requests.");
    }

    const source = normalizePublicBackendUrl(serverUrl);
    const headers = new Headers(requestHeaders);
    headers.set("Content-Type", "application/json");
    const response = await publicBackendFetch(`${source}/api/graphql`, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, variables }),
        signal,
    });
    if (!response.ok) {
        throw new Error(`GraphQL request failed with status ${response.status}`);
    }

    const payload = parseAnswer<TData>(await response.text(), getRequestedRecords(variables));
    if (payload.errors?.length) {
        // Payload reports a missing or unpublished record as an error with statusCode 404.
        if (payload.errors.every((error) => error.extensions?.statusCode === 404)) {
            throw new BackendNotFoundError(payload.errors[0].message);
        }
        throw new Error(payload.errors[0].message);
    }
    if (!payload.data) {
        throw new Error("Missing GraphQL data");
    }
    return withResponseSource(payload.data, source);
};

const SHORT_LIVED_CACHE_MAX_ENTRIES = 100;

/** All of a cache's results together, as characters of JSON; one full tribe list is far below it. */
const SHORT_LIVED_CACHE_MAX_CHARACTERS = 20_000_000;

type ShortLivedEntry<TResult> = { expiresAt: number; characters: number; value: Promise<TResult> };

/** Drops expired results, then the oldest ones, until the cache is within its limits. */
const trimCache = <TResult>(entries: Map<string, ShortLivedEntry<TResult>>) => {
    const now = Date.now();
    const kept = { entries: 0, characters: 0 };
    // Maps keep insertion order, so counting from the newest entry leaves the oldest ones over the limit.
    [...entries].reverse().forEach(([key, entry]) => {
        kept.entries += 1;
        kept.characters += entry.characters;
        if (
            entry.expiresAt <= now ||
            kept.entries > SHORT_LIVED_CACHE_MAX_ENTRIES ||
            kept.characters > SHORT_LIVED_CACHE_MAX_CHARACTERS
        ) {
            entries.delete(key);
        }
    });
};

/**
 * Memoizes a public, read-only lookup for `ttlMs` and shares one in-flight request between concurrent callers.
 * A rejected lookup is dropped at once, so the next caller retries. Only for data every visitor may see.
 */
export const memoizeShortLived = <TArgs extends unknown[], TResult>(
    ttlMs: number,
    getKey: (...args: TArgs) => string,
    load: (...args: TArgs) => Promise<TResult>,
) => {
    const entries = new Map<string, ShortLivedEntry<TResult>>();
    return (...args: TArgs): Promise<TResult> => {
        const key = getKey(...args);
        const now = Date.now();
        const cached = entries.get(key);
        if (cached && cached.expiresAt > now) {
            return cached.value;
        }
        entries.delete(key);
        const value = load(...args);
        const entry = { expiresAt: now + ttlMs, characters: 0, value };
        entries.set(key, entry);
        trimCache(entries);
        value.then(
            (result) => {
                entry.characters = String(JSON.stringify(result)).length;
                trimCache(entries);
            },
            () => {
                if (entries.get(key) === entry) {
                    entries.delete(key);
                }
            },
        );
        return value;
    };
};

export const createServerQueryFetcher = <TData, TVariables extends object | undefined>(query: string) => {
    return (
        variables: TVariables,
        serverUrl?: string,
        headers?: HeadersInit,
        signal?: AbortSignal,
    ): Promise<TData> => {
        return fetchServerQuery<TData, TVariables>(query, variables, serverUrl, headers, signal);
    };
};
