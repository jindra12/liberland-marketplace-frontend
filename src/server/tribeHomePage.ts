import type { GetServerSideProps } from "next";

import { BACKEND_URL } from "../backendUrl";
import { buildIdentityPageMetadata, fetchIdentityRelatedMetadata } from "../detailMetadata/identity";
import { ensureSiteSuffix, type DetailPageMetadata } from "../detailMetadata/shared";
import type { IdentityByIdQuery } from "../generated/graphql";
import { encodeServerUrlSegment, getTribeSlugPath } from "../routes";

import { createDetailPageProps } from "./detailPage";
import { fetchListedTribe, fetchListedTribeBySlug } from "./tribeSearch/utils";
import type { DetailRouteParams } from "./types";

type Tribe = NonNullable<IdentityByIdQuery["Identity"]>;

/** Tribe homepages share one metadata shape; slugged tribes always point search engines at /tribes/:slug/home. */
const buildTribeHomeMetadata = (
    identity: Tribe,
    canonicalPath: string,
    related?: Awaited<ReturnType<typeof fetchIdentityRelatedMetadata>>,
) => ({
    ...buildIdentityPageMetadata(identity, getTribeSlugPath(identity) ?? canonicalPath, related),
    title: ensureSiteSuffix(`${identity.name} homepage`),
});

/** /tribes/:id/:serverUrl/home */
export const getTribeHomeByIdProps = createDetailPageProps({
    fetcher: fetchListedTribe,
    buildVariables: (params) => (params.id ? { id: params.id } : null),
    selectEntity: (data) => data.Identity,
    fetchAdditionalData: fetchIdentityRelatedMetadata,
    buildMetadata: buildTribeHomeMetadata,
    buildCanonicalPath: (params, encodedServerUrl) => `/tribes/${params.id ?? ""}/${encodedServerUrl}/home`,
});

const getTribeHomeBySlugDetailProps = createDetailPageProps({
    fetcher: fetchListedTribeBySlug,
    buildVariables: (params) => (params.id ? { slug: params.id } : null),
    selectEntity: (data) => data.Identity,
    fetchAdditionalData: fetchIdentityRelatedMetadata,
    buildMetadata: buildTribeHomeMetadata,
    buildCanonicalPath: (params) => `/tribes/${encodeURIComponent(params.id ?? "")}/home`,
});

/** /tribes/:slug/home — a slug always names a tribe on the default backend. */
export const getTribeHomeBySlugProps: GetServerSideProps<DetailPageMetadata, DetailRouteParams> = (context) =>
    getTribeHomeBySlugDetailProps({
        ...context,
        params: { id: context.params?.id, serverUrl: encodeServerUrlSegment(BACKEND_URL) },
    });
