import { buildIdentityPageMetadata, fetchIdentityRelatedMetadata } from "../detailMetadata/identity";
import type { IdentityByIdQuery } from "../generated/graphql";
import { getTribeSlugDetailPath } from "../routes";

import { createDetailPageProps, onDefaultBackend } from "./detailPage";
import { fetchListedTribe, fetchListedTribeBySlug } from "./tribeSearch/utils";

type Tribe = NonNullable<IdentityByIdQuery["Identity"]>;

/** Slugged tribes always point search engines at /tribes/:slug/detail. */
const buildTribeDetailMetadata = (
    identity: Tribe,
    canonicalPath: string,
    related?: Awaited<ReturnType<typeof fetchIdentityRelatedMetadata>>,
) => buildIdentityPageMetadata(identity, getTribeSlugDetailPath(identity) ?? canonicalPath, related);

/** /tribes/:id/:serverUrl */
export const getTribeDetailByIdProps = createDetailPageProps({
    fetcher: fetchListedTribe,
    buildVariables: (params) => (params.id ? { id: params.id } : null),
    selectEntity: (data) => data.Identity,
    fetchAdditionalData: fetchIdentityRelatedMetadata,
    buildMetadata: buildTribeDetailMetadata,
    buildCanonicalPath: (params, encodedServerUrl) => `/tribes/${params.id ?? ""}/${encodedServerUrl}`,
});

/** /tribes/:slug/detail */
export const getTribeDetailBySlugProps = onDefaultBackend(
    createDetailPageProps({
        fetcher: fetchListedTribeBySlug,
        buildVariables: (params) => (params.id ? { slug: params.id } : null),
        selectEntity: (data) => data.Identity,
        fetchAdditionalData: fetchIdentityRelatedMetadata,
        buildMetadata: buildTribeDetailMetadata,
        buildCanonicalPath: (params) => `/tribes/${encodeURIComponent(params.id ?? "")}/detail`,
    }),
);
