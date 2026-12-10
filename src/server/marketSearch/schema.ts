import { z } from "zod";

import { MARKET_SEARCH_QUERY_MAX_LENGTH } from "../../marketSearch/constants";

/** GET /api/search: `q` is required; `tribe` (slug, ID or exact name) scopes the search to one tribe on `serverUrl`. */
export const marketSearchRequestSchema = z.object({
    q: z.string().trim().min(1).max(MARKET_SEARCH_QUERY_MAX_LENGTH),
    tribe: z.string().trim().min(1).max(MARKET_SEARCH_QUERY_MAX_LENGTH).optional(),
    /** Another public HTTPS backend to search instead of the default one. */
    serverUrl: z.string().url().optional(),
    format: z.enum(["json"]).optional(),
    /** `strict=true` leaves out the tribe's allies. */
    strict: z
        .enum(["true", "false"])
        .optional()
        .transform((value) => value === "true"),
});
