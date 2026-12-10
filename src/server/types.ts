import type { IncomingMessage } from "node:http";
import type { DetailPageMetadata } from "../detailMetadata/shared";
import type { PublicPageContent } from "../aiDiscovery/types";

export type GraphQLServerResponse<TData> = {
    data?: TData;
    errors?: Array<{ message: string; extensions?: { statusCode?: number } }>;
};

/** The backend answered, and the record does not exist or is not public (a draft, for example). */
export class BackendNotFoundError extends Error {}

export type ClientAddressRequest = {
    headers: Record<string, string | string[] | undefined>;
    socket: { remoteAddress?: string };
};

export type DetailRouteParams = {
    id?: string;
    serverUrl?: string;
};

export type FetchAdditionalDetailData<TEntity, TExtra> = (
    entity: TEntity,
    params: DetailRouteParams,
    serverUrl: string,
) => Promise<TExtra> | TExtra;

export type DetailPageConfig<TData, TVariables extends object | undefined, TEntity, TExtra = undefined> = {
    fetcher: (variables: TVariables, url?: string, headers?: HeadersInit) => Promise<TData>;
    buildVariables: (params: DetailRouteParams) => TVariables | null | undefined;
    selectEntity: (data: TData, params: DetailRouteParams) => TEntity | null | undefined;
    fetchAdditionalData?: FetchAdditionalDetailData<TEntity, TExtra>;
    buildMetadata: (entity: TEntity, canonicalPath: string, extraData?: TExtra) => DetailPageMetadata;
    buildCanonicalPath: (params: DetailRouteParams, encodedServerUrl: string) => string;
    /** Adjusts the page for its query string, e.g. a tribe homepage's `?q=` search. */
    enrichMetadata?: (
        metadata: DetailPageMetadata,
        entity: TEntity,
        query: Record<string, string | string[] | undefined>,
        serverUrl: string,
        /** The page request, for recording a search the page runs. */
        request: IncomingMessage,
    ) => Promise<DetailPageMetadata>;
};

export type CollectionRoute = "/companies" | "/tribes" | "/jobs" | "/products-services" | "/ventures" | "/posts";

export type CollectionPageProps = {
    content?: PublicPageContent;
    readableOnly?: boolean;
    jsonLdAlternateUrl?: string;
    title: string;
    description: string;
    canonicalPath: string;
    jsonLd: Record<string, unknown>[];
    extraMetaTags: Array<{ name?: string; property?: string; content: string }>;
    extraLinks: Array<{ href: string; rel: string }>;
};
