import axios from "axios";

import type { CompanyListingInput } from "../../generated/graphql";

import { LIST_BUSINESS_PATH, LIST_PARAMS, PENDING_LISTING_MAX_AGE_MS } from "./constants";
import type { CompanyListingDraft, ListingFormValues, ListParams, PendingListing, TribeOption } from "./types";

export const readListParams = (searchParams: URLSearchParams): ListParams =>
    LIST_PARAMS.reduce<ListParams>((params, name) => {
        const value = searchParams.get(name);
        return value ? { ...params, [name]: value } : params;
    }, {});

/** The /list query for these values, as an assistant would build it. */
export const buildListSearch = (params: ListParams, extra: Record<string, string> = {}): URLSearchParams => {
    const search = new URLSearchParams();
    LIST_PARAMS.forEach((name) => {
        const value = params[name];
        if (value) {
            search.set(name, value);
        }
    });
    Object.entries(extra).forEach(([name, value]) => search.set(name, value));
    return search;
};

export const buildListPath = (params: ListParams, extra: Record<string, string> = {}): string => {
    const query = buildListSearch(params, extra).toString();
    return query ? `${LIST_BUSINESS_PATH}?${query}` : LIST_BUSINESS_PATH;
};

/** A tribe given as its id, slug (liberterra) or name (Liberterra). */
export const matchTribe = (tribes: TribeOption[], value: string | undefined): string | undefined => {
    const wanted = value?.toLowerCase();
    return !wanted
        ? undefined
        : tribes.find(
              (tribe) => tribe.id === value || tribe.slug?.toLowerCase() === wanted || tribe.name.toLowerCase() === wanted,
          )?.id;
};

/** The form as the owner left it before signing in, if it was for this website and is recent. */
export const readPendingValues = (
    pending: PendingListing | undefined,
    website: string,
    now = Date.now(),
): ListingFormValues | null =>
    pending && pending.values.website === website && now - pending.savedAt <= PENDING_LISTING_MAX_AGE_MS
        ? pending.values
        : null;

/** What the owner's assistant wrote wins over what NSwap read from the site; values saved before sign-in win over both. */
export const buildInitialValues = (
    draft: CompanyListingDraft,
    params: ListParams,
    tribes: TribeOption[],
    pending: ListingFormValues | null,
): ListingFormValues => ({
    description: params.description ?? draft.description,
    email: params.email ?? draft.email ?? "",
    identity: matchTribe(tribes, params.tribe),
    imageUrl: draft.imageUrl ?? "",
    name: params.name ?? draft.name,
    phone: params.phone ?? draft.phone ?? "",
    website: draft.website,
    ...pending,
});

/** Empty optional fields are left out, so the backend keeps them unset. */
export const toListingInput = (values: ListingFormValues): CompanyListingInput => ({
    description: values.description || null,
    email: values.email || null,
    identity: values.identity ?? "",
    imageUrl: values.imageUrl || null,
    name: values.name ?? "",
    phone: values.phone || null,
    website: values.website,
});

export const fetchListingDraft = async (serverUrl: string, website: string): Promise<CompanyListingDraft> =>
    (
        await axios.get<CompanyListingDraft>(`${serverUrl.replace(/\/+$/, "")}/api/company-listings/draft`, {
            params: { website },
        })
    ).data;

export const readListingError = (error: unknown): string => {
    if (axios.isAxiosError<{ error?: string }>(error)) {
        return error.response?.data?.error ?? "NSwap could not be reached. Check your connection and try again.";
    }
    return error instanceof Error ? error.message : "Something went wrong. Try again.";
};

/** The nswap.io path of a listing, from the absolute URL the backend returns. */
export const toSitePath = (url: string): string => {
    const parsed = new URL(url, "https://nswap.io");
    return `${parsed.pathname}${parsed.search}`;
};

/** The confirmation page only talks to marketplaces this app already knows, never to one a link names. */
export const isKnownServerUrl = (serverUrl: string, urls: Array<{ value: string }>, authUrl: string): boolean =>
    [authUrl, ...urls.map((url) => url.value)].some(
        (known) => known.replace(/\/+$/, "") === serverUrl.replace(/\/+$/, ""),
    );
