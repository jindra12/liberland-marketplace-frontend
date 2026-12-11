import { z } from "zod";

import type { ExistingCompanyListing } from "../../components/listBusiness/types";
import { publicBackendFetch } from "../../server/security/utils";

const existingResponseSchema = z.object({
    existing: z.array(
        z.object({ claimable: z.boolean(), id: z.string(), name: z.string(), url: z.string() }),
    ),
});

/** Listings NSwap already has for this website, or null when the backend cannot say. */
export const fetchExistingListings = async (
    serverUrl: string,
    website: string,
    signal: AbortSignal,
): Promise<ExistingCompanyListing[] | null> => {
    try {
        const url = `${serverUrl}/api/company-listings/existing?${new URLSearchParams({ website }).toString()}`;
        const response = await publicBackendFetch(url, { signal });
        if (!response.ok) {
            return null;
        }
        const parsed = existingResponseSchema.safeParse(await response.json());
        return parsed.success ? parsed.data.existing : null;
    } catch (error) {
        console.error("MCP listing lookup failed", serverUrl, error instanceof Error ? error.message : error);
        return null;
    }
};
