/* eslint-disable import/no-default-export */
import type { NextApiRequest, NextApiResponse } from "next";

import { BACKEND_URL } from "../../../backendUrl";
import { marketSearchRequestSchema } from "../../../server/marketSearch/schema";
import { buildMarketSearchJson, fetchMarketSearch } from "../../../server/marketSearch/utils";
import { acquireRequestSlot } from "../../../server/security/limits";
import { checkRequestLimit, getClientRateLimitKey } from "../../../server/security/rateLimits";
import { isPublicBackendUrl } from "../../../server/security/utils";
import { tribeSearchFailure } from "../../../server/tribeSearch/results/utils";
import { findSearchTribe } from "../../../server/tribeSearch/utils";
import { trackServerSearch } from "../../../server/searchTracking";

/** GET /api/search?q=…[&tribe=…]: every category at once, as plain JSON. */
const handler = async (request: NextApiRequest, response: NextApiResponse) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    if (request.method !== "GET") {
        response.setHeader("Allow", "GET");
        response.status(405).json({ code: "METHOD_NOT_ALLOWED", error: "Use GET to search." });
        return;
    }
    const parsed = marketSearchRequestSchema.safeParse(request.query);
    if (!parsed.success) {
        response.status(400).json({ code: "INVALID_REQUEST", error: parsed.error.message });
        return;
    }
    if (parsed.data.serverUrl && !isPublicBackendUrl(parsed.data.serverUrl)) {
        response.status(400).json({
            code: "INVALID_SOURCE",
            error: "serverUrl must identify a public HTTPS backend without credentials, query, or fragment.",
        });
        return;
    }
    const clientKey = getClientRateLimitKey(request);
    const retryAfter = await checkRequestLimit(clientKey);
    if (retryAfter) {
        response.setHeader("Retry-After", retryAfter);
        response.status(429).json({ code: "RATE_LIMITED", error: "Request limit reached." });
        return;
    }
    const release = await acquireRequestSlot();
    if (!release) {
        response.status(503).json({ code: "SEARCH_CAPACITY", error: "Search capacity reached. Retry shortly." });
        return;
    }
    try {
        const serverUrl = parsed.data.serverUrl || BACKEND_URL;
        const tribe = parsed.data.tribe ? await findSearchTribe(parsed.data.tribe, serverUrl) : undefined;
        const result = await fetchMarketSearch(
            parsed.data.q,
            tribe ? { id: tribe.id, name: tribe.name, serverURL: tribe.serverURL || serverUrl, slug: tribe.slug } : undefined,
            serverUrl,
            parsed.data.strict,
        );
        if (result.categories.some((category) => !category.failed)) {
            await trackServerSearch({
                source: "api",
                tool: "GET /api/search",
                query: result.query,
                tribe: result.tribe?.name,
                resultCount: result.categories.reduce(
                    (total, category) => total + category.inScope.length + category.otherTribes.length,
                    0,
                ),
                clientKey,
            });
        }
        response.setHeader("Cache-Control", "public, max-age=60, stale-if-error=300");
        response.status(200).json(buildMarketSearchJson(result));
    } catch (error) {
        console.error("Market search failed", error);
        const failure = tribeSearchFailure(error);
        response.setHeader("Cache-Control", "no-store");
        response.status(failure.status).json(failure.body);
    } finally {
        release();
    }
};

export default handler;
