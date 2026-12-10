import type { ActiveTribe } from "../components/tribeContext/types";

import type { MARKET_SEARCH_CATEGORIES } from "./constants";

export type MarketSearchCategory = (typeof MARKET_SEARCH_CATEGORIES)[number];

export type MarketSearchCategoryKey = MarketSearchCategory["key"];

type IdentityReference = { id: string } | null | undefined;

/** The fields a search result needs for deciding which tribe it belongs to. */
export type MarketSearchDoc = {
    id: string;
    serverURL?: string | null;
    identity?: IdentityReference;
    allowedIdentities?: Array<{ id: string }> | null;
    company?: { serverURL?: string | null; identity?: IdentityReference } | null;
};

/**
 * A tribe's market: the tribe and the tribes it lists as allies (`connectedTribes`), all on the tribe's own backend.
 * Listings from anywhere in the market count as the tribe's.
 */
export type TribeMarket = {
    tribe: ActiveTribe;
    allies: ActiveTribe[];
};

/** A tribe market's results, and every other tribe's results kept apart for "more results". */
export type MarketSearchSplit<TDoc> = {
    own: TDoc[];
    others: TDoc[];
};
