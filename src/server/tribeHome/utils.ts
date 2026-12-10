import type { PublicPageItem } from "../../aiDiscovery/types";
import { formatUsdFromCents } from "../../components/shared/product/utils";
import { getRankedDocs } from "../../components/tribeHome/utils";
import { buildDetailUrl } from "../../detailMetadata/related";
import type { DetailPageMetadata } from "../../detailMetadata/shared";
import { TribeCompaniesDocument, TribeJobsDocument, TribeProductsDocument } from "../../generated/graphql";
import type {
    TribeCompaniesQuery,
    TribeDistanceInput,
    TribeJobsQuery,
    TribeProductsQuery,
    TribeProductsQueryVariables,
} from "../../generated/graphql";
import type { TribeMarket } from "../../marketSearch/types";
import { buildMarketSearchPath, getMarketDistances } from "../../marketSearch/utils";
import { routes } from "../../routes";
import { SITE_URL } from "../../siteUrl";
import {
    TRIBE_COLLECTIONS,
    TRIBE_HOME_LISTING_ENTITIES,
    TRIBE_HOME_LISTING_LIMIT,
    TRIBE_HOME_SEARCH_EXAMPLE,
} from "../../tribeSearch/constants";
import type { TribeEntity, TribeHomeListing, TribeListing, TribeListingItem } from "../../tribeSearch/types";
import { tribeCollectionPath } from "../../tribeSearch/utils";
import { describeTribeMarket, findVia, hasAllies } from "../marketSearch/market";
import { summarizeDescription } from "../marketSearch/utils";
import { fetchTribeListing } from "../tribeSearch/utils";
import { fetchServerQuery } from "../utils";

import type { TribeHomeTribe } from "./types";

const fetchTribeHomeListing = async (
    entity: TribeEntity,
    tribeId: string,
    serverUrl: string,
): Promise<TribeHomeListing> => {
    try {
        const listing = await fetchTribeListing({ entity, page: 1, limit: TRIBE_HOME_LISTING_LIMIT }, [tribeId], serverUrl);
        return { entity, listing };
    } catch (error) {
        console.error(`Tribe homepage ${entity} unavailable`, error);
        return { entity, listing: null };
    }
};

/** The first page of each category, fetched together; one failing category never hides the others. */
export const fetchTribeHomeListings = (tribeId: string, serverUrl: string) =>
    Promise.all(TRIBE_HOME_LISTING_ENTITIES.map((entity) => fetchTribeHomeListing(entity, tribeId, serverUrl)));

type RankedPage = {
    docs: Array<{ distance: number; score: number; doc: TribeListingItem }>;
    totalDocs: number;
    hasNextPage: boolean;
};

const fetchRanked = <TData>(document: string, tribes: TribeDistanceInput[], serverUrl: string) =>
    fetchServerQuery<TData, TribeProductsQueryVariables>(
        document,
        { tribes, page: 1, limit: TRIBE_HOME_LISTING_LIMIT },
        serverUrl,
    );

/** The same ranked feeds the interactive tribe homepage shows: the tribe's listings and its allies', together. */
const fetchRankedPage = async (entity: TribeEntity, tribes: TribeDistanceInput[], serverUrl: string): Promise<RankedPage> => {
    switch (entity) {
        case "products":
            return (await fetchRanked<TribeProductsQuery>(TribeProductsDocument, tribes, serverUrl)).TribeProducts;
        case "companies":
            return (await fetchRanked<TribeCompaniesQuery>(TribeCompaniesDocument, tribes, serverUrl)).TribeCompanies;
        case "jobs":
            return (await fetchRanked<TribeJobsQuery>(TribeJobsDocument, tribes, serverUrl)).TribeJobs;
    }
};

const fetchTribeMarketListing = async (
    entity: TribeEntity,
    market: TribeMarket,
    serverUrl: string,
): Promise<TribeHomeListing> => {
    const tribes = getMarketDistances(market);
    try {
        const page = await fetchRankedPage(entity, tribes, serverUrl);
        return { entity, listing: { docs: getRankedDocs(page.docs), totalDocs: page.totalDocs, hasNextPage: page.hasNextPage } };
    } catch (error) {
        console.error(`Tribe market ${entity} unavailable`, error);
        return { entity, listing: null };
    }
};

/** A tribe with allies lists its whole market; a tribe without lists only its own listings. */
export const fetchTribeMarketListings = (market: TribeMarket, serverUrl: string) =>
    hasAllies(market)
        ? Promise.all(TRIBE_HOME_LISTING_ENTITIES.map((entity) => fetchTribeMarketListing(entity, market, serverUrl)))
        : fetchTribeHomeListings(market.tribe.id, serverUrl);

const formatUsdPrice = (item: TribeListingItem) => {
    const amount = item.priceInUSDEnabled ? formatUsdFromCents(item.priceInUSD) : null;
    return amount ? `$${amount}` : "";
};

/** Price and seller come first: what a shopper scans for before the description. */
const describeListingItem = (entity: TribeEntity, item: TribeListingItem) =>
    [
        entity === "products" ? formatUsdPrice(item) : "",
        entity !== "companies" && item.company?.name ? `by ${item.company.name}` : "",
        summarizeDescription(item.description || ""),
    ]
        .filter(Boolean)
        .join(" · ");

const getListingName = (entity: TribeEntity, item: TribeListingItem) =>
    item.name || item.title || TRIBE_COLLECTIONS[entity].label;

const getListingUrl = (entity: TribeEntity, item: TribeListingItem, serverUrl: string) =>
    buildDetailUrl(TRIBE_COLLECTIONS[entity].path, item.id, item.serverURL || serverUrl);

const toListingItem = (entity: TribeEntity, item: TribeListingItem, serverUrl: string, market: TribeMarket): PublicPageItem => {
    const via = findVia(entity, item, market);
    return {
        name: getListingName(entity, item),
        description: describeListingItem(entity, item),
        url: getListingUrl(entity, item, serverUrl),
        ...(via ? { market: { name: market.tribe.name, via } } : {}),
    };
};

const getSectionTitle = (entity: TribeEntity, tribe: TribeHomeTribe) =>
    `${TRIBE_COLLECTIONS[entity].label} in ${tribe.name}`;

const toItemList = (entity: TribeEntity, listing: TribeListing, market: TribeMarket, homePath: string) => ({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${SITE_URL}${homePath}#${entity}`,
    name: getSectionTitle(entity, market.tribe),
    // A market spans several tribes, so it has no single collection page; its homepage lists it.
    url: hasAllies(market)
        ? `${SITE_URL}${homePath}`
        : `${SITE_URL}${tribeCollectionPath(entity, market.tribe.id, market.tribe.serverURL)}`,
    numberOfItems: listing.totalDocs,
    itemListElement: listing.docs.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: getListingName(entity, item),
        url: getListingUrl(entity, item, market.tribe.serverURL),
    })),
});

/** Links to everything listed: the tribe's own collections, or its allies' homepages when it has a market. */
const buildListingLinks = (market: TribeMarket, listed: Array<{ entity: TribeEntity; listing: TribeListing }>) =>
    hasAllies(market)
        ? market.allies.map((ally) => ({ name: `${ally.name} homepage (allied tribe)`, url: routes.tribes.home.getLink(ally) }))
        : listed.map((entry) => ({
              name: `All ${entry.listing.totalDocs} ${TRIBE_COLLECTIONS[entry.entity].label.toLowerCase()} in ${market.tribe.name}`,
              url: tribeCollectionPath(entry.entity, market.tribe.id, market.tribe.serverURL),
          }));

const describeListings = (market: TribeMarket, searchExampleUrl: string) => {
    const name = market.tribe.name;
    const scope = hasAllies(market) ? `${name}'s market` : name;
    return [
        describeTribeMarket(market),
        `Below are ${hasAllies(market) ? `the top listings in ${scope}` : `${name}'s top listings`}, each linking to its own page.`,
        `To search everything in ${scope}, add ?q= and your words to this address, for example ${searchExampleUrl}.`,
    ]
        .filter(Boolean)
        .join(" ");
};

/**
 * Puts the top listings of the tribe's market (its own and its allies') into the server HTML, markdown and JSON-LD,
 * so a reader given only the tribe's address can answer "what does this tribe sell?" without running JavaScript or
 * building a search URL.
 */
export const withTribeListings = (
    metadata: DetailPageMetadata,
    market: TribeMarket,
    listings: TribeHomeListing[],
): DetailPageMetadata => {
    const tribe = market.tribe;
    const homePath = routes.tribes.home.getLink(tribe);
    const searchExamplePath = buildMarketSearchPath(homePath, TRIBE_HOME_SEARCH_EXAMPLE);
    const listed = listings.flatMap((entry) =>
        entry.listing && entry.listing.totalDocs > 0 ? [{ entity: entry.entity, listing: entry.listing }] : [],
    );
    const content = metadata.content ?? { title: metadata.title, description: metadata.description, items: [], links: [] };
    return {
        ...metadata,
        jsonLd: [...metadata.jsonLd, ...listed.map((entry) => toItemList(entry.entity, entry.listing, market, homePath))],
        content: {
            ...content,
            description: `${content.description} ${describeListings(market, `${SITE_URL}${searchExamplePath}`)}`,
            sections: listings
                .filter((entry) => !entry.listing || entry.listing.docs.length > 0)
                .map((entry) => ({
                    title: entry.listing
                        ? getSectionTitle(entry.entity, tribe)
                        : `${getSectionTitle(entry.entity, tribe)} could not be loaded right now`,
                    items: (entry.listing?.docs ?? []).map((item) =>
                        toListingItem(entry.entity, item, tribe.serverURL, market),
                    ),
                })),
            links: [
                { name: `Search ${tribe.name} for “${TRIBE_HOME_SEARCH_EXAMPLE}”`, url: searchExamplePath },
                ...buildListingLinks(market, listed),
                { name: `${tribe.name} profile`, url: routes.tribes.detail.getLink(tribe) },
                ...content.links,
            ],
        },
    };
};
