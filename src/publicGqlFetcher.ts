import type { GraphQLServerResponse } from "./server/types";

/** Guest checkout must not send saved access tokens or browser session cookies. */
const postPublicGraphQL = async <TData, TVariables extends object>(
    query: string,
    variables: TVariables,
    serverUrl: string,
) => {
    const response = await fetch(`${serverUrl}/api/graphql`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables }),
    });
    const payload: GraphQLServerResponse<TData> = await response.json();
    return { payload, status: response.status, ok: response.ok };
};

const formatGraphQLErrors = (errors: NonNullable<GraphQLServerResponse<object>["errors"]>) =>
    errors.map((error) => error.message).join("\n");

export const publicGqlFetcher = async <TData, TVariables extends object>(
    query: string,
    variables: TVariables,
    serverUrl: string,
): Promise<TData> => {
    const result = await postPublicGraphQL<TData, TVariables>(query, variables, serverUrl);
    if (result.payload.errors?.length) {
        throw new Error(formatGraphQLErrors(result.payload.errors));
    }
    if (!result.ok || !result.payload.data) {
        throw new Error(`GraphQL request failed with status ${result.status}.`);
    }
    return result.payload.data;
};

/** Read-only guest lookups keep partial data, so one failing optional field does not hide the whole result. */
export const publicGqlPartialFetcher = async <TData, TVariables extends object>(
    query: string,
    variables: TVariables,
    serverUrl: string,
): Promise<TData> => {
    const result = await postPublicGraphQL<TData, TVariables>(query, variables, serverUrl);
    if (!result.payload.data) {
        throw new Error(
            result.payload.errors?.length
                ? formatGraphQLErrors(result.payload.errors)
                : `GraphQL request failed with status ${result.status}.`,
        );
    }
    if (result.payload.errors?.length) {
        console.error("Partial GraphQL response", formatGraphQLErrors(result.payload.errors));
    }
    return result.payload.data;
};
