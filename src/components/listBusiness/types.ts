import type { LIST_PARAMS } from "./constants";

export type ListParamName = (typeof LIST_PARAMS)[number];

/** What the owner or their assistant put in the link. */
export type ListParams = Partial<Record<ListParamName, string>>;

export type ExistingCompanyListing = {
    claimable: boolean;
    id: string;
    name: string;
    url: string;
};

/** GET /api/company-listings/draft on the backend. */
export type CompanyListingDraft = {
    description: string;
    email: string | null;
    existing: ExistingCompanyListing[];
    fetched: boolean;
    imageUrl: string | null;
    name: string;
    phone: string | null;
    website: string;
};

export type ListingFormValues = {
    description?: string;
    email?: string;
    identity?: string;
    imageUrl?: string;
    name?: string;
    phone?: string;
    website: string;
};

export type PendingListing = {
    savedAt: number;
    values: ListingFormValues;
};

export type TribeOption = {
    id: string;
    name: string;
    slug?: string | null;
};
