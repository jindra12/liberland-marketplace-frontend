import type { MarketSearchCategory, MarketSearchDoc } from "../../marketSearch/types";

type NamedIdentity = { id: string; name?: string | null; serverURL?: string | null } | null | undefined;

/** The fields every search result category shares, enough to list and link it. */
export type MarketSearchSource = Omit<MarketSearchDoc, "identity" | "company"> & {
    name?: string | null;
    title?: string | null;
    description?: string | null;
    meta?: { description?: string | null } | null;
    identity?: NamedIdentity;
    company?: { serverURL?: string | null; identity?: NamedIdentity } | null;
};

export type MarketSearchItem = {
    name: string;
    description: string;
    url: string;
    serverUrl: string;
    tribe?: { name: string; url: string };
    /** Within a tribe, the allied tribe a market result comes through; the tribe's own results have none. */
    via?: { name: string; url: string };
};

export type MarketSearchCategoryResult = {
    key: MarketSearchCategory["key"];
    label: MarketSearchCategory["label"];
    schemaType: MarketSearchCategory["schemaType"];
    /** Every result without a tribe; within one, its market's results: its own and its allies'. */
    inScope: MarketSearchItem[];
    /** Within a tribe, results from outside its market; listed after the market's. */
    otherTribes: MarketSearchItem[];
    /** The backend could not search this category. That is not the same as no results. */
    failed: boolean;
};

export type MarketSearchTribe = {
    id: string;
    name: string;
    serverURL: string;
    slug?: string | null;
};

export type MarketSearchResult = {
    query: string;
    serverUrl: string;
    tribe?: MarketSearchTribe;
    /** The tribes whose listings count as the tribe's own. */
    allies?: MarketSearchTribe[];
    /** The tribe's own listings only, without its allies'. */
    strict?: boolean;
    categories: MarketSearchCategoryResult[];
};
