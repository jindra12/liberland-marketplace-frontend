import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { checkRequestLimit, checkSearchQuota, getClientRateLimitKey } from "../../src/server/security/rateLimits";
import {
    CLIENT_RAG_SEARCHES_PER_HOUR,
    CLIENT_REQUESTS_PER_MINUTE,
    NETWORK_RAG_SEARCHES_PER_HOUR,
} from "../../src/server/security/constants";

export const securityRateChecks = {
    securityRateLimits: async () => {
        const client = randomUUID();
        const requests = await Promise.all(Array.from({ length: CLIENT_REQUESTS_PER_MINUTE }, () => checkRequestLimit(client)));
        assert(requests.every((retryAfter) => retryAfter === 0));
        assert(await checkRequestLimit(client) > 0);
        assert.equal(await checkRequestLimit(randomUUID()), 0);

        const searchClient = randomUUID();
        assert.equal(await checkSearchQuota(searchClient, CLIENT_RAG_SEARCHES_PER_HOUR - 1), 0);
        assert.equal(await checkSearchQuota(searchClient, 1), 0);
        assert(await checkSearchQuota(searchClient, 1) > 0);
        assert.equal(await checkSearchQuota(randomUUID(), 1), 0);
        return true;
    },
    securityNetworkLimits: async () => {
        const address = (remoteAddress: string) => getClientRateLimitKey({ headers: {}, socket: { remoteAddress } });
        assert.equal(address("2001:db8:7:1::1"), address("2001:db8:7:1:ffff::2"), "One /64 is one client");
        assert.notEqual(address("2001:db8:7:1::1"), address("2001:db8:7:2::1"));
        const clients = Array.from({ length: 6 }, (_, index) => address(`2001:db8:7:${index}::1`));
        const spend = (client: string) => checkSearchQuota(client, CLIENT_RAG_SEARCHES_PER_HOUR);
        const waits = await Promise.all(clients.map(spend));
        assert.equal(waits.filter((wait) => wait === 0).length, NETWORK_RAG_SEARCHES_PER_HOUR / CLIENT_RAG_SEARCHES_PER_HOUR);
        assert.equal(await checkSearchQuota(address("2001:db8:8:1::1"), 1), 0, "The next network has its own limit");
        assert.equal(await checkSearchQuota(address("192.0.2.77"), 1), 0);
        return true;
    },
    securityClientAddress: () => {
        const previousVercel = process.env.VERCEL;
        const request = {
            headers: { "x-vercel-forwarded-for": "198.51.100.10" },
            socket: { remoteAddress: "192.0.2.10" },
        };
        try {
            process.env.VERCEL = "0";
            assert.equal(getClientRateLimitKey(request), getClientRateLimitKey({ ...request, headers: {} }));
            process.env.VERCEL = "1";
            assert.notEqual(getClientRateLimitKey(request), getClientRateLimitKey({ ...request, headers: {} }));
            assert.equal(getClientRateLimitKey(request).length, 64);
        } finally {
            if (previousVercel === undefined) {
                delete process.env.VERCEL;
            } else {
                process.env.VERCEL = previousVercel;
            }
        }
        return true;
    },
};
