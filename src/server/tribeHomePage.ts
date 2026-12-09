import type { GetServerSideProps } from "next";

import { BACKEND_URL } from "../backendUrl";
import { buildIdentityPageMetadata, fetchIdentityRelatedMetadata } from "../detailMetadata/identity";
import { ensureSiteSuffix, type DetailPageMetadata } from "../detailMetadata/shared";
import type { IdentityByIdQuery } from "../generated/graphql";
import { buildMarketSearchAction } from "../marketSearch/utils";
import { encodeServerUrlSegment, getTribeSlugPath, routes } from "../routes";
import { SITE_URL } from "../siteUrl";

import { createDetailPageProps } from "./detailPage";
import { fetchMarketSearch, readMarketSearchQuery, withMarketSearchResults } from "./marketSearch/utils";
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

/**
 * Every tribe homepage advertises its own search. With `?q=`, the tribe's results and then other tribes' results
 * are in the server HTML, JSON-LD and markdown, so readers without JavaScript see them too.
 */
const addTribeSearch = async (
    metadata: DetailPageMetadata,
    identity: Tribe,
    query: Record<string, string | string[] | undefined>,
    serverUrl: string,
): Promise<DetailPageMetadata> => {
    const tribe = { id: identity.id, name: identity.name, serverURL: identity.serverURL || serverUrl, slug: identity.slug };
    const homePath = routes.tribes.home.getLink(tribe);
    const withSearchAction = {
        ...metadata,
        jsonLd: [
            ...metadata.jsonLd,
            {
                "@context": "https://schema.org",
                "@type": "WebPage",
                "@id": `${SITE_URL}${homePath}#search`,
                url: `${SITE_URL}${homePath}`,
                name: `${identity.name} homepage`,
                potentialAction: buildMarketSearchAction(
                    homePath,
                    `Search ${identity.name}`,
                    `Lists ${identity.name}'s products and services, companies, jobs, ventures and posts matching the words, then other tribes' matches.`,
                ),
            },
        ],
    };
    const term = readMarketSearchQuery(query);
    if (!term) {
        return withSearchAction;
    }
    try {
        return withMarketSearchResults(withSearchAction, await fetchMarketSearch(term, tribe, serverUrl));
    } catch (error) {
        console.error("Tribe homepage search unavailable", error);
        return withSearchAction;
    }
};

/** /tribes/:id/:serverUrl/home */
export const getTribeHomeByIdProps = createDetailPageProps({
    fetcher: fetchListedTribe,
    buildVariables: (params) => (params.id ? { id: params.id } : null),
    selectEntity: (data) => data.Identity,
    fetchAdditionalData: fetchIdentityRelatedMetadata,
    buildMetadata: buildTribeHomeMetadata,
    buildCanonicalPath: (params, encodedServerUrl) => `/tribes/${params.id ?? ""}/${encodedServerUrl}/home`,
    enrichMetadata: addTribeSearch,
});

const getTribeHomeBySlugDetailProps = createDetailPageProps({
    fetcher: fetchListedTribeBySlug,
    buildVariables: (params) => (params.id ? { slug: params.id } : null),
    selectEntity: (data) => data.Identity,
    fetchAdditionalData: fetchIdentityRelatedMetadata,
    buildMetadata: buildTribeHomeMetadata,
    buildCanonicalPath: (params) => `/tribes/${encodeURIComponent(params.id ?? "")}/home`,
    enrichMetadata: addTribeSearch,
});

/** /tribes/:slug/home — a slug always names a tribe on the default backend. */
export const getTribeHomeBySlugProps: GetServerSideProps<DetailPageMetadata, DetailRouteParams> = (context) =>
    getTribeHomeBySlugDetailProps({
        ...context,
        params: { id: context.params?.id, serverUrl: encodeServerUrlSegment(BACKEND_URL) },
    });
