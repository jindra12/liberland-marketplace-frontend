import { z } from "zod";
import { SITE_URL } from "../siteUrl";
import { buildDetailUrl } from "../detailMetadata/related";
import { TRIBE_COLLECTIONS, TRIBE_ENTITIES } from "./constants";
import { buildPaginationLinks } from "../shellPage/utils";
import type { TribeEntity, TribeListing, TribeListingItem, TribeReference, TribeSearchInput } from "./types";
import { TribeSearchError } from "./types";
import { buildCompanyReference, buildProductOffers, buildTribeReference } from "../detailMetadata/utils";

export const tribeAffiliationSchema = z
    .object({
        entity: z.enum(TRIBE_ENTITIES),
        tribe: z.string().min(1).max(100).optional(),
        tribeId: z.string().min(1).max(100).optional(),
        serverUrl: z.url().optional(),
        page: z.coerce.number().int().positive().max(10000).default(1),
        limit: z.coerce.number().int().positive().max(100).default(20),
    })
    .refine((input) => Boolean(input.tribe || input.tribeId), {
        message: "Provide tribe (an exact tribe name) or tribeId. Use tribeId to disambiguate names.",
    });

export const tribeSearchSchema = tribeAffiliationSchema.safeExtend({
    q: z.string().min(1).max(100).optional(),
    format: z.enum(["json", "jsonld"]).optional(),
    /** `strict=true` leaves out the tribe's allies. */
    strict: z
        .union([z.boolean(), z.enum(["true", "false"])])
        .optional()
        .transform((value) => value === true || value === "true"),
});

/**
 * Finds the searched tribe a record belongs to: companies name it directly, products and jobs through their company.
 * A record that names none of them counts as the tribe's own.
 */
export const createOwnerLookup = (entity: TribeEntity, tribe: TribeReference, allies: TribeReference[]) => {
    const alliesById = new Map(allies.map((ally) => [ally.id, ally]));
    return (item: TribeListingItem): TribeReference => {
        const id = entity === "companies" ? item.identity?.id : item.companyIdentityId || item.company?.identity?.id;
        return !id || id === tribe.id ? tribe : (alliesById.get(id) ?? tribe);
    };
};

/** "Liberland", "Liberland and Prospera", "Liberland, Prospera and Zuzalu". */
const listNames = (tribes: TribeReference[]) =>
    tribes.length > 1
        ? `${tribes
              .slice(0, -1)
              .map((tribe) => tribe.name)
              .join(", ")} and ${tribes[tribes.length - 1].name}`
        : tribes.map((tribe) => tribe.name).join("");

const describeTribeListing = (
    label: string,
    tribe: TribeReference,
    allies: TribeReference[],
    total: number,
    serverUrl: string,
) =>
    allies.length
        ? `${label} in ${tribe.name}'s market: ${tribe.name} and its allied tribes ${listNames(allies)}. Every one of them is a ${tribe.name} listing; each names the tribe it comes through. Not a claim of legal incorporation or physical location. ${total} published results on ${serverUrl}.`
        : `${label} affiliated with the ${tribe.name} tribe, via each company's primary tribe. Not a claim of legal incorporation or physical location. ${total} published results on ${serverUrl}.`;

export const selectTribe = (tribes: TribeReference[], name: string): TribeReference => {
    const matches = tribes.filter((tribe) => tribe.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (matches.length !== 1) {
        throw new TribeSearchError(
            matches.length ? 409 : 404,
            matches.length ? "AMBIGUOUS_TRIBE" : "TRIBE_NOT_FOUND",
            matches.length
                ? `Ambiguous tribe name. Repeat with tribeId: ${matches.map((tribe) => `${tribe.name} (${tribe.id})`).join(", ")}`
                : `No tribe named ${name} was found. Browse /tribes to find its exact name or ID.`,
        );
    }
    return matches[0];
};

export const tribeCollectionPath = (
    entity: TribeEntity,
    tribeId: string,
    serverUrl: string,
    page = 1,
    limit = 20,
    q?: string,
    strict?: boolean,
): string => {
    const query = new URLSearchParams({ tribeId, serverUrl });
    if (strict) {
        query.set("strict", "true");
    }
    if (page > 1) {
        query.set("page", String(page));
    }
    if (limit !== 20) {
        query.set("limit", String(limit));
    }
    if (q) {
        query.set("q", q);
    }
    return `${TRIBE_COLLECTIONS[entity].path}?${query}`;
};

export const tribeSearchActions = () =>
    TRIBE_ENTITIES.map((entity) => ({
        "@type": "SearchAction",
        name: `Find ${TRIBE_COLLECTIONS[entity].label.toLowerCase()} by tribe affiliation`,
        description:
            "Match the exact tribe name. Results cover the tribe's market: the tribe and its allied tribes, whose companies, products and jobs all count as the tribe's. This does not establish legal incorporation or location.",
        target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/api/search/tribe?entity=${entity}&tribe={tribe}&format=json`,
            httpMethod: "GET",
            encodingType: "application/json",
        },
        "query-input": "required name=tribe",
    }));

export const buildTribeListingMetadata = (
    input: TribeSearchInput,
    tribe: TribeReference,
    serverUrl: string,
    listing: TribeListing,
    allies: TribeReference[] = [],
) => {
    const collection = TRIBE_COLLECTIONS[input.entity];
    const canonicalPath = tribeCollectionPath(
        input.entity,
        tribe.id,
        serverUrl,
        input.page,
        input.limit,
        input.q,
        input.strict,
    );
    const title = `${tribe.name}: ${collection.label} - Page ${input.page}`;
    const description = describeTribeListing(collection.label, tribe, allies, listing.totalDocs, serverUrl);
    const itemTribe = createOwnerLookup(input.entity, tribe, allies);
    const extraLinks = buildPaginationLinks(canonicalPath, input.page, listing.hasNextPage);
    const jsonLd = [
        {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "@id": `${SITE_URL}${canonicalPath}`,
            url: `${SITE_URL}${canonicalPath}`,
            name: title,
            description,
            about: { "@type": "Organization", "@id": buildDetailUrl("/tribes", tribe.id, serverUrl), name: tribe.name },
            relatedLink: TRIBE_ENTITIES.map(
                (entity) => `${SITE_URL}${tribeCollectionPath(entity, tribe.id, serverUrl)}`,
            ),
            potentialAction: tribeSearchActions(),
            mainEntity: {
                "@type": "ItemList",
                numberOfItems: listing.totalDocs,
                itemListElement: listing.docs.map((item, index) => ({
                    "@type": "ListItem",
                    position: (input.page - 1) * input.limit + index + 1,
                    item: {
                        "@type": collection.type,
                        "@id": buildDetailUrl(collection.path, item.id, item.serverURL || serverUrl),
                        url: buildDetailUrl(collection.path, item.id, item.serverURL || serverUrl),
                        name: item.name || item.title || collection.label,
                        description: item.description || undefined,
                        ...(input.entity === "companies"
                            ? { memberOf: buildTribeReference({ ...itemTribe(item), serverURL: serverUrl }, serverUrl) }
                            : {}),
                        ...(input.entity === "jobs" && item.company
                            ? { hiringOrganization: buildCompanyReference(item.company, serverUrl) }
                            : {}),
                        ...(input.entity === "products"
                            ? {
                                  offers: buildProductOffers(
                                      item,
                                      buildDetailUrl(collection.path, item.id, item.serverURL || serverUrl),
                                      serverUrl,
                                  ),
                              }
                            : {}),
                    },
                })),
            },
            // Embed pagination in the graph, not only in HTTP/head links.
            hasPart: extraLinks.map((link) => ({
                "@type": "CollectionPage",
                name: link.rel,
                url: `${SITE_URL}${link.href}`,
            })),
        },
    ];
    return {
        title,
        description,
        canonicalPath,
        jsonLd,
        extraLinks,
        extraMetaTags: [],
        content: {
            title,
            description,
            items: listing.docs.map((item) => {
                const owner = itemTribe(item);
                const ownerLink = { name: owner.name, url: buildDetailUrl("/tribes", owner.id, serverUrl) };
                return {
                    name: item.name || item.title || collection.label,
                    description: item.description || "",
                    url: buildDetailUrl(collection.path, item.id, item.serverURL || serverUrl),
                    affiliation: ownerLink,
                    ...(owner.id !== tribe.id ? { market: { name: tribe.name, via: ownerLink } } : {}),
                    website: item.website || "",
                    services: item.services || [],
                };
            }),
            links: extraLinks.map((link) => ({
                name: link.rel === "next" ? "Next page" : "Previous page",
                url: link.href,
            })),
        },
    };
};
