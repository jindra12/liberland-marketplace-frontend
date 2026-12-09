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
};

export type MarketSearchCategoryResult = {
    key: MarketSearchCategory["key"];
    label: MarketSearchCategory["label"];
    schemaType: MarketSearchCategory["schemaType"];
    /** Every result without a tribe; the tribe's own results within one. */
    inScope: MarketSearchItem[];
    /** Within a tribe, other tribes' results; listed after the tribe's own. */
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
    categories: MarketSearchCategoryResult[];
};
