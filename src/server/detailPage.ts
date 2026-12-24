import type { GetServerSideProps } from "next";
import { BACKEND_URL } from "../backendUrl";
import { withContentSource } from "../aiDiscovery/utils";
import type { DetailPageMetadata } from "../detailMetadata/shared";
import { decodeServerUrlSegment } from "../routes";
import { normalizePublicBackendUrl } from "./security/utils";
import { BackendNotFoundError } from "./types";
import type { DetailPageConfig, DetailRouteParams } from "./types";
import { encodeServerUrlSegment } from "../routes";
import { jsonLdPageResponse, withPageLimits } from "./jsonLd/utils";
import { fetchOptionalDetailData } from "./utils";

export const createDetailPageProps = <TData, TVariables extends object | undefined, TEntity, TExtra = undefined>(
    config: DetailPageConfig<TData, TVariables, TEntity, TExtra>,
): GetServerSideProps<DetailPageMetadata, DetailRouteParams> => {
    return withPageLimits(async (context) => {
        const id = context.params?.id;
        const encodedServerUrl = context.params?.serverUrl;
        if (typeof id !== "string" || typeof encodedServerUrl !== "string") {
            return { notFound: true };
        }

        const decodedServerUrl = decodeServerUrlSegment(encodedServerUrl);
        if (!decodedServerUrl) {
            return { notFound: true };
        }

        try {
            const serverUrl = normalizePublicBackendUrl(decodedServerUrl);
            const params = { id, serverUrl: encodedServerUrl };
            const variables = config.buildVariables(params);
            if (!variables) {
                return { notFound: true };
            }

            const data = await config.fetcher(variables, serverUrl);
            const entity = config.selectEntity(data, params);
            if (!entity) {
                return { notFound: true };
            }

            const extraData = await fetchOptionalDetailData(config.fetchAdditionalData, entity, params, serverUrl);
            const metadata = config.buildMetadata(
                entity,
                config.buildCanonicalPath(params, encodeServerUrlSegment(serverUrl)),
                extraData,
            );
            const page = config.enrichMetadata
                ? await config.enrichMetadata(metadata, entity, context.query, serverUrl, context.req)
                : metadata;
            return jsonLdPageResponse(
                withContentSource(page, serverUrl),
                context.query,
                context.res,
                context.req.headers.accept,
            );
        } catch (error) {
            // A delisted or deleted record is gone, not a backend outage: 404 lets crawlers drop the page.
            if (error instanceof BackendNotFoundError) {
                return { notFound: true };
            }
            console.error(error);
            context.res.statusCode = 503;
            context.res.setHeader("Cache-Control", "no-store");
            context.res.setHeader("Retry-After", "60");
            return jsonLdPageResponse(
                {
                    title: "Marketplace information temporarily unavailable",
                    description: "The source backend is temporarily unavailable. Please retry shortly.",
                    canonicalPath: config.buildCanonicalPath({ id, serverUrl: encodedServerUrl }, encodedServerUrl),
                    jsonLd: [],
                },
                context.query,
                context.res,
                context.req.headers.accept,
            );
        }
    });
};

/** Readable routes such as /tribes/:slug carry no backend segment: they always name the default backend. */
export const onDefaultBackend =
    (
        getProps: GetServerSideProps<DetailPageMetadata, DetailRouteParams>,
    ): GetServerSideProps<DetailPageMetadata, DetailRouteParams> =>
    (context) =>
        getProps({ ...context, params: { id: context.params?.id, serverUrl: encodeServerUrlSegment(BACKEND_URL) } });
