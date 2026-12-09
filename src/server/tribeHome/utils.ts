import type { PublicPageItem } from "../../aiDiscovery/types";
import { formatUsdFromCents } from "../../components/shared/product/utils";
import { buildDetailUrl } from "../../detailMetadata/related";
import type { DetailPageMetadata } from "../../detailMetadata/shared";
import { buildMarketSearchPath } from "../../marketSearch/utils";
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
import { summarizeDescription } from "../marketSearch/utils";
import { fetchTribeListing } from "../tribeSearch/utils";

import type { TribeHomeTribe } from "./types";

const fetchTribeHomeListing = async (
    entity: TribeEntity,
    tribeId: string,
    serverUrl: string,
): Promise<TribeHomeListing> => {
    try {
        const listing = await fetchTribeListing({ entity, page: 1, limit: TRIBE_HOME_LISTING_LIMIT }, tribeId, serverUrl);
        return { entity, listing };
    } catch (error) {
        console.error(`Tribe homepage ${entity} unavailable`, error);
        return { entity, listing: null };
    }
};

/** The first page of each category, fetched together; one failing category never hides the others. */
export const fetchTribeHomeListings = (tribeId: string, serverUrl: string) =>
    Promise.all(TRIBE_HOME_LISTING_ENTITIES.map((entity) => fetchTribeHomeListing(entity, tribeId, serverUrl)));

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

const toListingItem = (entity: TribeEntity, item: TribeListingItem, serverUrl: string): PublicPageItem => ({
    name: getListingName(entity, item),
    description: describeListingItem(entity, item),
    url: getListingUrl(entity, item, serverUrl),
});

const getSectionTitle = (entity: TribeEntity, tribe: TribeHomeTribe) =>
    `${TRIBE_COLLECTIONS[entity].label} in ${tribe.name}`;

const toItemList = (entity: TribeEntity, listing: TribeListing, tribe: TribeHomeTribe, homePath: string) => ({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${SITE_URL}${homePath}#${entity}`,
    name: getSectionTitle(entity, tribe),
    url: `${SITE_URL}${tribeCollectionPath(entity, tribe.id, tribe.serverURL)}`,
    numberOfItems: listing.totalDocs,
    itemListElement: listing.docs.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: getListingName(entity, item),
        url: getListingUrl(entity, item, tribe.serverURL),
    })),
});

/**
 * Puts the tribe's top listings into the server HTML, markdown and JSON-LD, so a reader given only the tribe's
 * address can answer "what does this tribe sell?" without running JavaScript or building a search URL.
 */
export const withTribeListings = (
    metadata: DetailPageMetadata,
    tribe: TribeHomeTribe,
    listings: TribeHomeListing[],
): DetailPageMetadata => {
    const homePath = routes.tribes.home.getLink(tribe);
    const searchExamplePath = buildMarketSearchPath(homePath, TRIBE_HOME_SEARCH_EXAMPLE);
    const listed = listings.flatMap((entry) =>
        entry.listing && entry.listing.totalDocs > 0 ? [{ entity: entry.entity, listing: entry.listing }] : [],
    );
    const content = metadata.content ?? { title: metadata.title, description: metadata.description, items: [], links: [] };
    return {
        ...metadata,
        jsonLd: [...metadata.jsonLd, ...listed.map((entry) => toItemList(entry.entity, entry.listing, tribe, homePath))],
        content: {
            ...content,
            description:
                `${content.description} Below are ${tribe.name}'s top listings, each linking to its own page. ` +
                `To search everything in ${tribe.name}, add ?q= and your words to this address, ` +
                `for example ${SITE_URL}${searchExamplePath}.`,
            sections: listings
                .filter((entry) => !entry.listing || entry.listing.docs.length > 0)
                .map((entry) => ({
                    title: entry.listing
                        ? getSectionTitle(entry.entity, tribe)
                        : `${getSectionTitle(entry.entity, tribe)} could not be loaded right now`,
                    items: (entry.listing?.docs ?? []).map((item) => toListingItem(entry.entity, item, tribe.serverURL)),
                })),
            links: [
                { name: `Search ${tribe.name} for “${TRIBE_HOME_SEARCH_EXAMPLE}”`, url: searchExamplePath },
                ...listed.map((entry) => ({
                    name: `All ${entry.listing.totalDocs} ${TRIBE_COLLECTIONS[entry.entity].label.toLowerCase()} in ${tribe.name}`,
                    url: tribeCollectionPath(entry.entity, tribe.id, tribe.serverURL),
                })),
                { name: `${tribe.name} profile`, url: routes.tribes.detail.getLink(tribe) },
                ...content.links,
            ],
        },
    };
};
