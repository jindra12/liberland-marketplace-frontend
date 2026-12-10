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

    const payload = (await response.json()) as GraphQLServerResponse<TData>;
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

export const createServerQueryFetcher = <TData, TVariables extends object | undefined>(query: string) => {
    return (variables: TVariables, serverUrl?: string, headers?: HeadersInit): Promise<TData> => {
        return fetchServerQuery<TData, TVariables>(query, variables, serverUrl, headers);
    };
};
