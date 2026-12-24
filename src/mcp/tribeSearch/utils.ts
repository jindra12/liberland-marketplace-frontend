import { z } from "zod";

import { callBackendTool, parseBackendToolResult } from "../backend";
import { withNamedSource } from "../../components/query/provenanceUtils";
import { fetchTribeMarket } from "../../server/marketSearch/market";
import { buildTribeListingMetadata, selectTribe, tribeAffiliationSchema } from "../../tribeSearch/utils";
import type { TribeListing, TribeReference, TribeSearchInput } from "../../tribeSearch/types";

/** find_by_tribe input. `strict` exists for membership checks only; it is off unless set. */
export const findByTribeSchema = tribeAffiliationSchema.safeExtend({
    strict: z
        .boolean()
        .optional()
        .describe("Leave unset. Only for checking direct registration: drops the tribe's allied tribes' records."),
});

export const findBackendEntitiesByTribe = async (
    input: TribeSearchInput,
    serverUrl: string,
    signal: AbortSignal,
) => {
    tribeAffiliationSchema.parse(input);
    const tribe = withNamedSource(await resolveBackendTribe(input, serverUrl, signal), serverUrl);
    // A tribe's records include its allies' unless the caller asks for the tribe's own only.
    const allies = input.strict
        ? []
        : (await fetchTribeMarket({ id: tribe.id, name: tribe.name, serverURL: serverUrl })).allies.map((ally) => ({
              id: ally.id,
              name: ally.name,
          }));
    const affiliation = input.entity === "companies" ? "identity" : "companyIdentityId";
    // This discovery tool always reads anonymously, so backend access rules restrict it
    // to published records even when the gateway caller can also read private drafts.
    const reply = parseBackendToolResult<TribeListing>(await callBackendTool(serverUrl, undefined, "list_entities", {
        entity: input.entity,
        page: input.page,
        limit: input.limit,
        where: { AND: [
            { [affiliation]: { in: [tribe.id, ...allies.map((ally) => ally.id)] } },
            ...(input.entity === "companies" ? [{ isPrivate: { equals: false } }] : []),
        ] },
    }, signal));
    const result = withNamedSource({ ...reply, docs: reply.docs.slice(0, input.limit) }, serverUrl);
    const metadata = buildTribeListingMetadata(input, tribe, serverUrl, result, allies);
    return {
        tribe,
        allies,
        ...(allies.length
            ? { market: `Every record here is a ${tribe.name} record: the tribe's market includes its allied tribes.` }
            : {}),
        ...result,
        url: metadata.jsonLd[0].url,
        pagination: metadata.extraLinks,
        jsonLd: metadata.jsonLd,
    };
};

const resolveBackendTribe = async (
    input: TribeSearchInput,
    serverUrl: string,
    signal: AbortSignal,
): Promise<TribeReference> => {
    if (input.tribeId) {
        const tribe = parseBackendToolResult<TribeReference | null>(await callBackendTool(serverUrl, undefined, "get_entity", {
            entity: "identities", id: input.tribeId,
        }, signal));
        if (!tribe) {
            throw new Error(`Tribe ${input.tribeId} was not found on ${serverUrl}.`);
        }
        return tribe;
    }
    const result = parseBackendToolResult<{ docs: TribeReference[]; hasNextPage: boolean }>(
        await callBackendTool(serverUrl, undefined, "list_entities", {
            entity: "identities", page: 1, limit: 100, where: { name: { like: input.tribe } },
        }, signal),
    );
    if (result.hasNextPage) {
        throw new Error("Too many matching tribes. Repeat with tribeId.");
    }
    return selectTribe(result.docs, input.tribe!);
};
