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

    const headers = new Headers(requestHeaders);
    headers.set("Content-Type", "application/json");
    const response = await publicBackendFetch(`${normalizePublicBackendUrl(serverUrl)}/api/graphql`, {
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
    return payload.data;
};

const SHORT_LIVED_CACHE_MAX_ENTRIES = 500;

/**
 * Memoizes a public, read-only lookup for `ttlMs` and shares one in-flight request between concurrent callers.
 * A rejected lookup is dropped at once, so the next caller retries. Only for data every visitor may see.
 */
export const memoizeShortLived = <TArgs extends unknown[], TResult>(
    ttlMs: number,
    getKey: (...args: TArgs) => string,
    load: (...args: TArgs) => Promise<TResult>,
) => {
    const entries = new Map<string, { expiresAt: number; value: Promise<TResult> }>();
    return (...args: TArgs): Promise<TResult> => {
        const key = getKey(...args);
        const now = Date.now();
        const cached = entries.get(key);
        if (cached && cached.expiresAt > now) {
            return cached.value;
        }
        entries.delete(key);
        if (entries.size >= SHORT_LIVED_CACHE_MAX_ENTRIES) {
            // Maps keep insertion order, so the first key is the oldest entry.
            entries.delete(entries.keys().next().value!);
        }
        const value = load(...args);
        entries.set(key, { expiresAt: now + ttlMs, value });
        value.catch(() => {
            if (entries.get(key)?.value === value) {
                entries.delete(key);
            }
        });
        return value;
    };
};

export const createServerQueryFetcher = <TData, TVariables extends object | undefined>(query: string) => {
    return (variables: TVariables, serverUrl?: string, headers?: HeadersInit): Promise<TData> => {
        return fetchServerQuery<TData, TVariables>(query, variables, serverUrl, headers);
    };
};
