import { ListIdentitiesDocument } from "../../generated/graphql";
import type {
    IdentityByIdQuery,
    IdentityByIdQueryVariables,
    ListIdentitiesQuery,
    ListIdentitiesQueryVariables,
} from "../../generated/graphql";
import { fetchListCompaniesByIdentity, fetchListJobsByIdentity, fetchListProductsByIdentity } from "../queries";
import { fetchServerQuery, memoizeShortLived } from "../utils";
import { createRequestDeadline, normalizePublicBackendUrl } from "../security/utils";
import { buildTribeListingMetadata, selectTribe } from "../../tribeSearch/utils";
import type { TribeListing, TribeReference, TribeSearchInput } from "../../tribeSearch/types";
import { TribeSearchError } from "../../tribeSearch/types";
import { matchesServiceQuery } from "./results/utils";
import { buildDetailUrl } from "../../detailMetadata/related";
import { fetchTribeMarket } from "../marketSearch/market";

const fetchTribes = async (
    serverUrl: string,
    signal = createRequestDeadline(),
    page = 1,
): Promise<NonNullable<ListIdentitiesQuery["Identities"]>["docs"]> => {
    // Read identities directly: a backend's search index may be stale or unavailable.
    const result = await fetchServerQuery<ListIdentitiesQuery, ListIdentitiesQueryVariables>(
        ListIdentitiesDocument,
        { page, limit: 100 },
        serverUrl,
        undefined,
        signal,
    );
    if (!result.Identities) {
        throw new Error("Backend omitted the tribes result.");
    }
    if (!result.Identities.hasNextPage) {
        return result.Identities.docs;
    }
    if (page >= 5) {
        throw new Error("Too many tribes for name lookup. Browse /tribes and repeat with tribeId.");
    }
    return [...result.Identities.docs, ...(await fetchTribes(serverUrl, signal, page + 1))];
};

type ListedTribe = Awaited<ReturnType<typeof fetchTribes>>[number];

const TRIBE_LIST_CACHE_TTL_MS = 60_000;

// Every tribe page and tribe search reads the whole tribe list (up to five pages) before its own queries start.
const fetchCachedTribes = memoizeShortLived(
    TRIBE_LIST_CACHE_TTL_MS,
    (serverUrl: string) => serverUrl,
    (serverUrl: string) => fetchTribes(serverUrl),
);

const RECENT_TRIBE_LIST_CACHE_TTL_MS = 5_000;

const fetchRecentTribes = memoizeShortLived(
    RECENT_TRIBE_LIST_CACHE_TTL_MS,
    (serverUrl: string) => serverUrl,
    (serverUrl: string) => fetchTribes(serverUrl),
);

/** The tribe matching `predicate`. A cached list without it gives way to a recent one, so a new tribe is found within seconds. */
const findListedTribe = async (serverUrl: string, predicate: (tribe: ListedTribe) => boolean) =>
    (await fetchCachedTribes(serverUrl)).find(predicate) ?? (await fetchRecentTribes(serverUrl)).find(predicate);

export const fetchListedTribe = async (
    variables: IdentityByIdQueryVariables,
    serverUrl = process.env.REACT_APP_BACKEND_URL,
): Promise<IdentityByIdQuery> => {
    if (!serverUrl) {
        throw new Error("REACT_APP_BACKEND_URL is required.");
    }
    return { Identity: await findListedTribe(normalizePublicBackendUrl(serverUrl), (tribe) => tribe.id === variables.id) };
};

/** Readable tribe homepages (/tribes/:slug) name a tribe on the default backend by its slug. */
export const fetchListedTribeBySlug = async (
    variables: { slug: string },
    serverUrl = process.env.REACT_APP_BACKEND_URL,
): Promise<IdentityByIdQuery> => {
    if (!serverUrl) {
        throw new Error("REACT_APP_BACKEND_URL is required.");
    }
    const slug = variables.slug.toLowerCase();
    return { Identity: await findListedTribe(normalizePublicBackendUrl(serverUrl), (tribe) => tribe.slug === slug) };
};

/** A tribe named by slug, ID or exact name, the ways public search lets a reader name one. */
export const findSearchTribe = async (value: string, serverUrl: string, signal?: AbortSignal) => {
    const tribes = await fetchTribes(normalizePublicBackendUrl(serverUrl), signal);
    const slug = value.toLowerCase();
    const direct = tribes.find((tribe) => tribe.slug === slug || tribe.id === value);
    if (direct) {
        return direct;
    }
    const named = selectTribe(tribes, value);
    return tribes.find((tribe) => tribe.id === named.id)!;
};

const resolveTribe = async (
    input: TribeSearchInput,
    serverUrl: string,
    signal: AbortSignal,
): Promise<TribeReference> => {
    // Legacy tribes can be listed and filtered by ID even when their by-ID resolver fails.
    const tribes = await fetchTribes(serverUrl, signal);
    if (input.tribeId) {
        const tribe = tribes.find((candidate) => candidate.id === input.tribeId);
        if (!tribe) {
            throw new TribeSearchError(404, "TRIBE_NOT_FOUND", `Tribe ${input.tribeId} was not found on ${serverUrl}.`);
        }
        return tribe;
    }
    return selectTribe(tribes, input.tribe!);
};

/** One page of the records belonging to any of the tribes: a tribe and its allies, or the tribe alone. */
export const fetchTribeListing = async (
    input: TribeSearchInput,
    tribeIds: string[],
    serverUrl: string,
    signal?: AbortSignal,
): Promise<TribeListing> => {
    const variables = { identityIds: tribeIds, page: input.page, limit: input.limit, sort: "-contentRankScore" };
    switch (input.entity) {
        case "companies": {
            const result = await fetchListCompaniesByIdentity(variables, serverUrl, undefined, signal);
            if (!result.Companies) {
                throw new Error("Backend omitted the tribe companies result.");
            }
            return result.Companies;
        }
        case "products": {
            const result = await fetchListProductsByIdentity(variables, serverUrl, undefined, signal);
            if (!result.Products) {
                throw new Error("Backend omitted the tribe products result.");
            }
            return result.Products;
        }
        case "jobs": {
            const result = await fetchListJobsByIdentity(variables, serverUrl, undefined, signal);
            if (!result.Jobs) {
                throw new Error("Backend omitted the tribe jobs result.");
            }
            return result.Jobs;
        }
    }
};

/** Characters of listings that one text search reads; two thousand listings of the usual length are far below it. */
const MAX_SCANNED_CHARACTERS = 10_000_000;

const fetchAllTribeListings = async (
    input: TribeSearchInput,
    tribeIds: string[],
    serverUrl: string,
    signal: AbortSignal,
    page = 1,
    scannedCharacters = 0,
): Promise<TribeListing["docs"]> => {
    const listing = await fetchTribeListing({ ...input, page, limit: 100 }, tribeIds, serverUrl, signal);
    if (!listing.hasNextPage) {
        return listing.docs;
    }
    const characters = scannedCharacters + JSON.stringify(listing.docs).length;
    if (page >= 20 || characters > MAX_SCANNED_CHARACTERS) {
        throw new TribeSearchError(
            503,
            "SEARCH_TOO_LARGE",
            "Too many affiliated records for a complete text scan. Browse the paginated collection instead.",
        );
    }
    const following = await fetchAllTribeListings(input, tribeIds, serverUrl, signal, page + 1, characters);
    return [...listing.docs, ...following];
};

const fetchMatchingListing = async (
    input: TribeSearchInput,
    tribeIds: string[],
    serverUrl: string,
    signal: AbortSignal,
): Promise<TribeListing> => {
    const [items, products] = await Promise.all([
        fetchAllTribeListings(input, tribeIds, serverUrl, signal),
        input.entity === "companies"
            ? fetchAllTribeListings({ ...input, entity: "products" }, tribeIds, serverUrl, signal)
            : [],
    ]);
    const productsByCompany = Map.groupBy(products, (product) => product.company?.id);
    const matches = items
        .map((item) => ({
            ...item,
            services: (productsByCompany.get(item.id) ?? []).map((product) => ({
                id: product.id,
                name: product.name || "Product or service",
                description: product.description || "",
                url: buildDetailUrl("/products-services", product.id, product.serverURL || serverUrl),
            })),
        }))
        .filter((item) => matchesServiceQuery(item, input.q!));
    const offset = (input.page - 1) * input.limit;
    return {
        docs: matches.slice(offset, offset + input.limit),
        totalDocs: matches.length,
        hasNextPage: offset + input.limit < matches.length,
    };
};

/** A record's services are built from its published products; the listing query itself never asks for any. */
const withoutServices = (listing: TribeListing): TribeListing => ({
    ...listing,
    docs: listing.docs.map((item) => ({ ...item, services: [] })),
});

export const fetchTribeSearchResult = async (input: TribeSearchInput, signal = createRequestDeadline()) => {
    const configuredUrl = input.serverUrl || process.env.REACT_APP_BACKEND_URL;
    if (!configuredUrl) {
        throw new Error("REACT_APP_BACKEND_URL is required.");
    }
    const serverUrl = (() => {
        try {
            return normalizePublicBackendUrl(configuredUrl);
        } catch (error) {
            if (!input.serverUrl) {
                throw error;
            }
            throw new TribeSearchError(
                400,
                "INVALID_SOURCE",
                "serverUrl must identify a public HTTPS backend without credentials, query, or fragment.",
            );
        }
    })();
    const resolvedTribe = await resolveTribe(input, serverUrl, signal);
    const tribe = { id: resolvedTribe.id, name: resolvedTribe.name };
    // A tribe's records include its allies' unless the caller asks for the tribe's own only.
    const allies = input.strict
        ? []
        : (await fetchTribeMarket({ ...tribe, serverURL: serverUrl })).allies.map((ally) => ({ id: ally.id, name: ally.name }));
    const tribeIds = [tribe.id, ...allies.map((ally) => ally.id)];
    const listing = input.q
        ? await fetchMatchingListing(input, tribeIds, serverUrl, signal)
        : withoutServices(await fetchTribeListing(input, tribeIds, serverUrl, signal));
    return { input, tribe, allies, serverUrl, listing };
};

export const fetchTribeSearchMetadata = async (input: TribeSearchInput) => {
    const result = await fetchTribeSearchResult(input);
    return buildTribeListingMetadata(input, result.tribe, result.serverUrl, result.listing, result.allies);
};
