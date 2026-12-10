import type { TRIBE_ENTITIES } from "./constants";
import type { MetadataCompany, MetadataProduct, MetadataTribe } from "../detailMetadata/types";

export type TribeEntity = typeof TRIBE_ENTITIES[number];

export type TribeReference = { id: string; name: string };

export type TribeSearchInput = {
    entity: TribeEntity;
    tribe?: string;
    tribeId?: string;
    serverUrl?: string;
    page: number;
    limit: number;
    q?: string;
    format?: "json" | "jsonld";
    /** Only the tribe's own records, without its allies'. Off unless asked for. */
    strict?: boolean;
};

export type TribeListingItem = MetadataProduct & {
    id: string;
    name?: string | null;
    title?: string | null;
    description?: string | null;
    serverURL?: string | null;
    /** A product's or job's company's tribe. */
    companyIdentityId?: string | null;
    company?: MetadataCompany | null;
    identity?: MetadataTribe | null;
    website?: string | null;
    services?: Array<{ id: string; name: string; description: string; url: string }>;
};

export type TribeSearchResult = {
    input: TribeSearchInput;
    tribe: TribeReference;
    /** The tribes whose records count as the tribe's own; none with `strict`. */
    allies: TribeReference[];
    serverUrl: string;
    listing: TribeListing;
};

export class TribeSearchError extends Error {
    constructor(public status: number, public code: string, message: string) {
        super(message);
    }
}

export type TribeListing = {
    docs: TribeListingItem[];
    totalDocs: number;
    hasNextPage: boolean;
};

/** A tribe homepage's first page of one category; null when the backend could not list it. */
export type TribeHomeListing = {
    entity: TribeEntity;
    listing: TribeListing | null;
};
