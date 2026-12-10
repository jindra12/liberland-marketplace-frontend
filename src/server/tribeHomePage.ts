import type { IncomingMessage } from "node:http";
import { buildIdentityPageMetadata, fetchIdentityRelatedMetadata } from "../detailMetadata/identity";
import { ensureSiteSuffix, type DetailPageMetadata } from "../detailMetadata/shared";
import type { IdentityByIdQuery } from "../generated/graphql";
import { buildMarketSearchAction } from "../marketSearch/utils";
import { getTribeSlugPath, routes } from "../routes";
import { SITE_URL } from "../siteUrl";

import { createDetailPageProps, onDefaultBackend } from "./detailPage";
import { fetchTribeMarket } from "./marketSearch/market";
import { fetchMarketSearch, readMarketSearchQuery, withMarketSearchResults } from "./marketSearch/utils";
import type { TribeHomeTribe } from "./tribeHome/types";
import { fetchTribeMarketListings, withTribeListings } from "./tribeHome/utils";
import { trackPageSearch } from "./searchTracking";
import { fetchListedTribe, fetchListedTribeBySlug } from "./tribeSearch/utils";

type Tribe = NonNullable<IdentityByIdQuery["Identity"]>;

/** Tribe homepages share one metadata shape; slugged tribes always point search engines at /tribes/:slug. */
const buildTribeHomeMetadata = (
    identity: Tribe,
    canonicalPath: string,
    related?: Awaited<ReturnType<typeof fetchIdentityRelatedMetadata>>,
) => ({
    ...buildIdentityPageMetadata(identity, getTribeSlugPath(identity) ?? canonicalPath, related),
    title: ensureSiteSuffix(`${identity.name} homepage`),
});

/**
 * Every tribe homepage advertises its own search. Readers without JavaScript get, in the server HTML, JSON-LD and
 * markdown, the top listings of the tribe's market (the tribe and its allies) or, with `?q=`, the market's results
 * and then other tribes' results.
 */
const addTribeHomeContent = async (
    metadata: DetailPageMetadata,
    identity: Tribe,
    query: Record<string, string | string[] | undefined>,
    serverUrl: string,
    request: IncomingMessage,
): Promise<DetailPageMetadata> => {
    const tribe: TribeHomeTribe = {
        id: identity.id,
        name: identity.name,
        serverURL: identity.serverURL || serverUrl,
        slug: identity.slug,
    };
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
                    `Lists the products and services, companies, jobs, ventures and posts in ${identity.name}'s market (${identity.name} and its allied tribes) matching the words, then other tribes' matches.`,
                ),
            },
        ],
    };
    const term = readMarketSearchQuery(query);
    // `strict=true` shows the tribe's own listings only, without its allies'.
    const strict = query.strict === "true";
    if (!term) {
        const market = strict ? { tribe, allies: [] } : await fetchTribeMarket(tribe);
        return withTribeListings(withSearchAction, market, await fetchTribeMarketListings(market, serverUrl));
    }
    try {
        const result = await fetchMarketSearch(term, tribe, serverUrl, strict);
        await trackPageSearch(request, result);
        return withMarketSearchResults(withSearchAction, result);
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
    enrichMetadata: addTribeHomeContent,
});

/** /tribes/:slug — a slug always names a tribe on the default backend. */
export const getTribeHomeBySlugProps = onDefaultBackend(
    createDetailPageProps({
        fetcher: fetchListedTribeBySlug,
        buildVariables: (params) => (params.id ? { slug: params.id } : null),
        selectEntity: (data) => data.Identity,
        fetchAdditionalData: fetchIdentityRelatedMetadata,
        buildMetadata: buildTribeHomeMetadata,
        buildCanonicalPath: (params) => `/tribes/${encodeURIComponent(params.id ?? "")}`,
        enrichMetadata: addTribeHomeContent,
    }),
);
