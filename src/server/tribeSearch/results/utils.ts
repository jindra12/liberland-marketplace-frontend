import { buildDetailUrl } from "../../../detailMetadata/related";
import { SITE_URL } from "../../../siteUrl";
import { TRIBE_COLLECTIONS } from "../../../tribeSearch/constants";
import type { TribeListingItem, TribeReference, TribeSearchResult } from "../../../tribeSearch/types";
import { TribeSearchError } from "../../../tribeSearch/types";

export const matchesServiceQuery = (item: TribeListingItem, query: string): boolean => {
    const words =
        `${item.name || item.title || ""} ${item.description || ""} ${(item.services || []).map((service) => `${service.name} ${service.description}`).join(" ")}`
            .toLocaleLowerCase()
            .match(/[\p{L}\p{N}]+/gu) || [];
    const terms = query.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    return (
        terms.length > 0 &&
        terms.every((term) =>
            words.some(
                (word) => word === term || (term === "web" && ["website", "websites", "frontend"].includes(word)),
            ),
        )
    );
};

/** The searched tribe a record belongs to: companies name it directly, products and jobs through their company. */
const findOwner = (result: TribeSearchResult, item: TribeListingItem): TribeReference => {
    const id =
        result.input.entity === "companies" ? item.identity?.id : item.companyIdentityId || item.company?.identity?.id;
    return [result.tribe, ...result.allies].find((tribe) => tribe.id === id) ?? result.tribe;
};

export const buildTribeJsonResponse = (result: TribeSearchResult) => {
    const tribeIds = [result.tribe.id, ...result.allies.map((ally) => ally.id)];
    const toTribeLink = (tribe: TribeReference) => ({
        ...tribe,
        url: buildDetailUrl("/tribes", tribe.id, result.serverUrl),
    });
    const pageUrl = (page: number) => {
        const url = new URL("/api/search/tribe", SITE_URL);
        Object.entries({
            entity: result.input.entity,
            tribeId: result.tribe.id,
            serverUrl: result.serverUrl,
            page: String(page),
            limit: String(result.input.limit),
            format: "json",
            ...(result.input.q ? { q: result.input.q } : {}),
            ...(result.input.strict ? { strict: "true" } : {}),
        }).forEach(([key, value]) => url.searchParams.set(key, value));
        return url.href;
    };
    return {
        entity: result.input.entity,
        tribe: { ...toTribeLink(result.tribe), allies: result.allies.map(toTribeLink) },
        serverUrl: result.serverUrl,
        affiliationSemantics: result.allies.length
            ? `${result.tribe.name}'s market: records of ${result.tribe.name} and of its allied tribes (tribe.allies). Every doc is a ${result.tribe.name} record; via names the ally it comes through. Not a claim of physical location or legal incorporation.`
            : "Primary company tribe relationship, not a claim of physical location or legal incorporation.",
        affiliationEvidence: {
            field: result.input.entity === "companies" ? "identity" : "companyIdentityId",
            in: tribeIds,
            source: result.serverUrl,
            method: "Backend relationship-filtered GraphQL query; never description keyword matching.",
        },
        query: result.input.q || "",
        docs: result.listing.docs.map((item) => {
            const owner = findOwner(result, item);
            return {
                id: item.id,
                name: item.name || item.title,
                description: item.description || "",
                url: buildDetailUrl(
                    TRIBE_COLLECTIONS[result.input.entity].path,
                    item.id,
                    item.serverURL || result.serverUrl,
                ),
                serverUrl: item.serverURL || result.serverUrl,
                tribe: owner,
                market: result.tribe.name,
                ...(owner.id !== result.tribe.id ? { via: toTribeLink(owner) } : {}),
                website: item.website,
                services: item.services || [],
            };
        }),
        totalDocs: result.listing.totalDocs,
        page: result.input.page,
        limit: result.input.limit,
        totalPages: Math.ceil(result.listing.totalDocs / result.input.limit),
        hasNextPage: result.listing.hasNextPage,
        links: {
            self: pageUrl(result.input.page),
            next: result.listing.hasNextPage ? pageUrl(result.input.page + 1) : null,
            previous: result.input.page > 1 ? pageUrl(result.input.page - 1) : null,
        },
    };
};

export const tribeSearchFailure = (error: unknown) => {
    if (error instanceof TribeSearchError) {
        return { status: error.status, body: { code: error.code, error: error.message } };
    }
    return {
        status: 502,
        body: {
            code: "BACKEND_SEARCH_FAILED",
            error: "The source backend could not complete the search. This is not an empty result.",
        },
    };
};
