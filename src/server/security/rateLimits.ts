import { createHash } from "node:crypto";
import { isDefaultBackendUrl } from "../../backendUrl";
import type { ClientAddressRequest } from "../types";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { Mutex } from "async-mutex";
import ipaddr from "ipaddr.js";
import {
    CLIENT_PAGES_PER_MINUTE,
    CLIENT_RAG_SEARCHES_PER_HOUR,
    CLIENT_REQUESTS_PER_MINUTE,
    CLIENT_SOLANA_CALLS_PER_MINUTE,
    GLOBAL_PAGES_PER_MINUTE,
    GLOBAL_RAG_SEARCHES_PER_HOUR,
    GLOBAL_REQUESTS_PER_MINUTE,
    GLOBAL_SOLANA_CALLS_PER_MINUTE,
    LIGHT_USE_PAGES_PER_MINUTE,
    LIGHT_USE_RAG_SEARCHES_PER_HOUR,
    LIGHT_USE_REQUESTS_PER_MINUTE,
    LIGHT_USE_SOLANA_CALLS_PER_MINUTE,
    NETWORK_PAGES_PER_MINUTE,
    NETWORK_RAG_SEARCHES_PER_HOUR,
    NETWORK_REQUESTS_PER_MINUTE,
    NETWORK_SOLANA_CALLS_PER_MINUTE,
    RESERVED_PAGES_PER_MINUTE,
    RESERVED_RAG_SEARCHES_PER_HOUR,
    RESERVED_REQUESTS_PER_MINUTE,
    RESERVED_SOLANA_CALLS_PER_MINUTE,
} from "./constants";

type UsageLimits = {
    client: RateLimiterMemory;
    network: RateLimiterMemory;
    shared: RateLimiterMemory;
    /** Clients within this use may also spend the reserved part of the shared limit. */
    lightUse: number;
    reserved: number;
};

const requestLimits: UsageLimits = {
    client: new RateLimiterMemory({ points: CLIENT_REQUESTS_PER_MINUTE, duration: 60 }),
    network: new RateLimiterMemory({ points: NETWORK_REQUESTS_PER_MINUTE, duration: 60 }),
    shared: new RateLimiterMemory({ points: GLOBAL_REQUESTS_PER_MINUTE, duration: 60 }),
    lightUse: LIGHT_USE_REQUESTS_PER_MINUTE,
    reserved: RESERVED_REQUESTS_PER_MINUTE,
};
const searchLimits: UsageLimits = {
    client: new RateLimiterMemory({ points: CLIENT_RAG_SEARCHES_PER_HOUR, duration: 3600 }),
    network: new RateLimiterMemory({ points: NETWORK_RAG_SEARCHES_PER_HOUR, duration: 3600 }),
    shared: new RateLimiterMemory({ points: GLOBAL_RAG_SEARCHES_PER_HOUR, duration: 3600 }),
    lightUse: LIGHT_USE_RAG_SEARCHES_PER_HOUR,
    reserved: RESERVED_RAG_SEARCHES_PER_HOUR,
};

const pageLimits: UsageLimits = {
    client: new RateLimiterMemory({ points: CLIENT_PAGES_PER_MINUTE, duration: 60 }),
    network: new RateLimiterMemory({ points: NETWORK_PAGES_PER_MINUTE, duration: 60 }),
    shared: new RateLimiterMemory({ points: GLOBAL_PAGES_PER_MINUTE, duration: 60 }),
    lightUse: LIGHT_USE_PAGES_PER_MINUTE,
    reserved: RESERVED_PAGES_PER_MINUTE,
};

const solanaLimits: UsageLimits = {
    client: new RateLimiterMemory({ points: CLIENT_SOLANA_CALLS_PER_MINUTE, duration: 60 }),
    network: new RateLimiterMemory({ points: NETWORK_SOLANA_CALLS_PER_MINUTE, duration: 60 }),
    shared: new RateLimiterMemory({ points: GLOBAL_SOLANA_CALLS_PER_MINUTE, duration: 60 }),
    lightUse: LIGHT_USE_SOLANA_CALLS_PER_MINUTE,
    reserved: RESERVED_SOLANA_CALLS_PER_MINUTE,
};

const NETWORK_SEPARATOR = ":";

/** The /48 network an IPv6 client's key starts with; an IPv4 client's own key. */
export const getNetworkKey = (clientKey: string): string => clientKey.split(NETWORK_SEPARATOR)[0];

const budgetLock = new Mutex();

const consumeBudgets = (limits: UsageLimits, clientKey: string, points: number, sharedPoints = points) =>
    budgetLock.runExclusive(async () => {
        const networkKey = getNetworkKey(clientKey);
        const used = (await limits.client.get(clientKey))?.consumedPoints ?? 0;
        const budgets = [
            { limiter: limits.client, key: clientKey, points, reserved: 0 },
            ...(networkKey !== clientKey ? [{ limiter: limits.network, key: networkKey, points, reserved: 0 }] : []),
            {
                limiter: limits.shared,
                key: "gateway",
                points: sharedPoints,
                reserved: used + points > limits.lightUse ? limits.reserved : 0,
            },
        ].filter((budget) => budget.points > 0);
        const waits = await Promise.all(
            budgets.map(async ({ limiter, key, points: needed, reserved }) => {
                const record = await limiter.get(key);
                return record && record.msBeforeNext > 0 && record.remainingPoints < needed + reserved
                    ? Math.max(1, Math.ceil(record.msBeforeNext / 1000))
                    : 0;
            }),
        );
        const retryAfter = Math.max(...waits);
        if (retryAfter) {
            return retryAfter;
        }
        // Check every bucket before charging any; concurrent admissions use the same lock.
        await Promise.all(budgets.map(({ limiter, key, points: needed }) => limiter.consume(key, needed)));
        return 0;
    });

const hashNetwork = (network: string) => createHash("sha256").update(network).digest("hex");

const hashIpv6Network = (address: ipaddr.IPv6, prefix: number) =>
    hashNetwork(ipaddr.IPv6.networkAddressFromCIDR(`${address.toString()}/${prefix}`).toString());

/** One key per IPv4 address or IPv6 /64; an IPv6 key starts with the key of the /48 network around it. */
export const getClientRateLimitKey = (request: ClientAddressRequest): string => {
    // Forwarded headers are trusted only when Vercel controls the ingress.
    const vercelAddress = process.env.VERCEL === "1" ? request.headers["x-vercel-forwarded-for"] : undefined;
    const address = typeof vercelAddress === "string" ? vercelAddress : request.socket.remoteAddress;
    const parsed = address && ipaddr.isValid(address) ? ipaddr.process(address) : undefined;
    return parsed instanceof ipaddr.IPv6
        ? [hashIpv6Network(parsed, 48), hashIpv6Network(parsed, 64)].join(NETWORK_SEPARATOR)
        : hashNetwork(parsed?.toString() || "unidentified-client");
};

export const checkRequestLimit = async (clientKey: string, requests = 1): Promise<number> => {
    return consumeBudgets(requestLimits, clientKey, requests);
};

export const checkPageLimit = async (clientKey: string): Promise<number> => {
    return consumeBudgets(pageLimits, clientKey, 1);
};

export const checkSolanaRpcLimit = async (clientKey: string): Promise<number> => {
    return consumeBudgets(solanaLimits, clientKey, 1);
};

/** Every searched backend counts for the client; the shared limit protects the default backend's AI costs only. */
export const checkSearchQuota = async (
    clientKey: string,
    backendCount: number,
    defaultBackendCount = backendCount,
): Promise<number> => {
    return consumeBudgets(searchLimits, clientKey, backendCount, defaultBackendCount);
};

export const checkBackendSearchQuota = async (clientKey: string, serverUrls: string[]): Promise<number> => {
    return checkSearchQuota(clientKey, serverUrls.length, serverUrls.filter(isDefaultBackendUrl).length);
};
