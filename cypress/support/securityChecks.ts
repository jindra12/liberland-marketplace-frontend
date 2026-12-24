import assert from "node:assert/strict";
import dns from "node:dns";
import { mock } from "node:test";
import { syncBuiltinESMExports } from "node:module";
import { setImmediate } from "node:timers/promises";
import { inspect } from "node:util";
import { createMocks } from "node-mocks-http";
import type { NextApiRequest, NextApiResponse } from "next";
import { GuardedFetchErrorCode, isGuardedFetchError, isSafeIpAddress } from "guarded-fetch";
import { authorizationForBackend } from "../../src/mcp/backend";
import { discoverBackends } from "../../src/mcp/discovery";
import { addSyndicatedServer, listSyndicatedServers, removeSyndicatedServer } from "../../src/mcp/session";
import { acquireRequestSlot } from "../../src/server/security/limits";
import { getClientRateLimitKey } from "../../src/server/security/rateLimits";
import { normalizePublicBackendUrl, publicBackendFetch } from "../../src/server/security/utils";
import {
    DISCOVERY_CONCURRENCY,
    MAX_ACTIVE_REQUESTS,
    MAX_ACTIVE_REQUESTS_PER_CLIENT,
    MAX_DISCOVERY_DEPTH,
    MAX_DISCOVERY_SERVERS,
    MAX_RESPONSE_BYTES,
    MAX_SESSIONS,
    MAX_SERVERS_PER_SESSION,
    SESSION_TTL_MS,
} from "../../src/server/security/constants";
import { fetchCompanyById } from "../../src/server/queries";
import { CompanyByIdDocument } from "../../src/generated/graphql";
import { securityRateChecks } from "./securityRateChecks";
import { withBackend } from "./publicDiscoveryChecks";

export const securityChecks = {
    ...securityRateChecks,
    securityServerQueries: async () => {
        const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
        syncBuiltinESMExports();
        const fetchMock = mock.method(
            globalThis,
            "fetch",
            async (input: string | URL | Request, init?: RequestInit) => {
                const request = new Request(input, init);
                assert.equal(request.url, "https://company.example/api/graphql");
                assert.equal(request.method, "POST");
                assert.equal(request.headers.get("Authorization"), null);
                assert.deepEqual(await request.json(), { query: CompanyByIdDocument, variables: { id: "company-id" } });
                return Response.json({ data: { Company: null } });
            },
        );
        try {
            const answer = await fetchCompanyById({ id: "company-id" }, "https://company.example");
            assert.equal(answer.Company, null);
            await assert.rejects(
                fetchCompanyById({ id: "company-id" }, "https://127.0.0.1"),
                /public network addresses/,
            );
            await assert.rejects(
                fetchCompanyById({ id: "company-id" }, "https://[::ffff:127.0.0.1]"),
                /public network addresses/,
            );
            await assert.rejects(
                fetchCompanyById({ id: "company-id" }, "https://company.example?redirect=local"),
                /without credentials, queries, or fragments/,
            );
            assert.equal(fetchMock.mock.callCount(), 1);
        } finally {
            fetchMock.mock.restore();
            lookup.mock.restore();
            syncBuiltinESMExports();
        }
        return true;
    },
    securityShortLivedCache: async () => {
        const { memoizeShortLived } = await import("../../src/server/utils");
        const loads: string[] = [];
        const now = { value: 1_800_000_000_000 };
        const clock = mock.method(Date, "now", () => now.value);
        const read = memoizeShortLived(60_000, (key: string, _size?: number) => key, async (key: string, size = 10) => {
            loads.push(key);
            return "x".repeat(size);
        });
        const countLoads = async (keys: string[]) => {
            const before = loads.length;
            await keys.reduce<Promise<unknown>>((previous, key) => previous.then(() => read(key)), Promise.resolve());
            return loads.length - before;
        };
        try {
            assert.equal(await countLoads(["a", "a", "a"]), 1, "A repeated lookup is answered from the cache");
            now.value += 60_000;
            assert.equal(await countLoads(["a"]), 1, "An expired result is loaded again");
            assert.equal(await countLoads(Array.from({ length: 100 }, (_, index) => `small-${index}`)), 100);
            assert.equal(await countLoads(["small-0", "small-99"]), 0, "The newest hundred results stay");
            assert.equal(await countLoads(["a"]), 1, "Older results leave first");
            await read("large-1", 12_000_000);
            assert.equal(await countLoads(["large-1"]), 0);
            await read("large-2", 12_000_000);
            assert.equal(await countLoads(["large-2"]), 0);
            assert.equal(await countLoads(["large-1"]), 1, "Large results together stay within the cache's size");
        } finally {
            clock.mock.restore();
        }
        return true;
    },
    securityAddresses: () => {
        [
            "127.0.0.1",
            "10.0.0.1",
            "169.254.169.254",
            "100.64.0.1",
            "::1",
            "fc00::1",
            "fe80::1",
            "::ffff:127.0.0.1",
        ].forEach((value) => {
            assert.equal(isSafeIpAddress(value), false, value);
        });
        ["8.8.8.8", "2606:4700:4700::1111"].forEach((value) => assert.equal(isSafeIpAddress(value), true));
        [
            "https://127.0.0.1",
            "https://2130706433",
            "https://[::1]",
            "http://example.com",
            "https://user:pass@example.com",
            "https://example.com?secret=x",
        ].forEach((value) => {
            assert.throws(() => normalizePublicBackendUrl(value));
        });
        assert.equal(normalizePublicBackendUrl("https://EXAMPLE.com/market/"), "https://example.com/market");
        return true;
    },
    securityDns: async () => {
        const lookup = mock.method(dns.promises, "lookup", async () => [
            { address: "8.8.8.8", family: 4 },
            { address: "127.0.0.1", family: 4 },
        ]);
        syncBuiltinESMExports();
        try {
            await assert.rejects(publicBackendFetch("https://private-dns.example/api/graphql"), (error: Error) => {
                assert(isGuardedFetchError(error));
                assert.equal(error.code, GuardedFetchErrorCode.HOSTNAME_UNSAFE);
                return true;
            });
            assert.equal(lookup.mock.callCount(), 1);
        } finally {
            lookup.mock.restore();
            syncBuiltinESMExports();
        }
        return true;
    },
    securityResponseLimits: async () => {
        const lookup = mock.method(dns.promises, "lookup", async () => [{ address: "8.8.8.8", family: 4 }]);
        syncBuiltinESMExports();
        const fetchMock = mock.method(
            globalThis,
            "fetch",
            async (_input: string | URL | Request, init?: RequestInit) => {
                assert.equal(init?.redirect, "manual");
                assert(init?.signal);
                return new Response(
                    new ReadableStream<Uint8Array>({
                        start: (controller) => {
                            controller.enqueue(new Uint8Array(MAX_RESPONSE_BYTES + 1));
                            controller.close();
                        },
                    }),
                );
            },
        );
        try {
            await assert.rejects(
                async () => {
                    const response = await publicBackendFetch("https://public.example/api/graphql");
                    await response.text();
                },
                (error: Error) => {
                    assert(isGuardedFetchError(error));
                    assert.equal(error.code, GuardedFetchErrorCode.RESPONSE_TOO_LARGE);
                    return true;
                },
            );
        } finally {
            fetchMock.mock.restore();
            lookup.mock.restore();
            syncBuiltinESMExports();
        }
        return true;
    },
    securityTokenScope: () => {
        const authorization = { value: "Bearer test-secret", serverUrl: "https://one.example" };
        assert.equal(authorizationForBackend(authorization, "https://one.example/"), authorization.value);
        assert.equal(authorizationForBackend(authorization, "https://two.example"), undefined);
        assert.equal(authorizationForBackend(undefined, "https://one.example"), undefined);
        return true;
    },
    securityDiscovery: async () => {
        const query = mock.fn(async () => {
            return {
                servers: Array.from({ length: 100 }, (_, index) => ({ serverUrl: `https://server-${index}.example` })),
            };
        });
        const result = await discoverBackends(["https://root.example"], query, AbortSignal.timeout(5000));
        assert.equal(query.mock.callCount(), MAX_DISCOVERY_SERVERS);
        assert.equal(result.servers.length, MAX_DISCOVERY_SERVERS);
        assert.equal(result.truncated, true);
        const cycle = await discoverBackends(
            ["https://root.example"],
            async () => ({
                servers: [{ serverUrl: "https://root.example" }],
            }),
            AbortSignal.timeout(5000),
        );
        assert.deepEqual(cycle.servers, ["https://root.example"]);
        assert.equal(cycle.truncated, false);

        const directory = mock.fn(async (serverUrl: string) => {
            if (serverUrl === "https://down.example") {
                throw new Error("Backend is down.");
            }
            return { servers: [] };
        });
        const partial = await discoverBackends(
            ["https://ROOT.example/", "https://root.example", "https://127.0.0.1", "https://down.example"],
            directory,
            AbortSignal.timeout(5000),
        );
        assert.deepEqual(partial.servers, ["https://root.example"]);
        assert.equal(partial.failed.length, 2);
        assert.equal(directory.mock.callCount(), 2);
        assert.equal(partial.truncated, false);

        const deep = await discoverBackends(
            ["https://root.example"],
            async (serverUrl) => ({
                servers: [{ serverUrl: `${serverUrl}/child` }],
            }),
            AbortSignal.timeout(5000),
        );
        assert.equal(deep.servers.length, MAX_DISCOVERY_DEPTH + 1);
        assert.equal(deep.truncated, true);

        const cancelled = await discoverBackends(["https://root.example"], directory, AbortSignal.abort());
        assert.deepEqual(cancelled.servers, []);
        assert.equal(cancelled.truncated, true);
        assert.equal(directory.mock.callCount(), 2);

        const gate = Promise.withResolvers<void>();
        const concurrentQuery = mock.fn(async () => {
            await gate.promise;
            return { servers: [] };
        });
        const concurrent = discoverBackends(
            Array.from({ length: DISCOVERY_CONCURRENCY + 2 }, (_, index) => `https://parallel-${index}.example`),
            concurrentQuery,
            AbortSignal.timeout(5000),
        );
        await setImmediate();
        assert.equal(concurrentQuery.mock.callCount(), DISCOVERY_CONCURRENCY);
        gate.resolve();
        assert.equal((await concurrent).servers.length, DISCOVERY_CONCURRENCY + 2);
        return true;
    },
    securitySessions: async () => {
        await withBackend(
            async () => {
                const issuer = "https://session-issuer.example";
                Array.from({ length: 1000 }, (_, index) => listSyndicatedServers(`Bearer read-only-${index}`));
                await Promise.all(
                    Array.from({ length: MAX_SESSIONS }, async (_, index) => {
                        assert.deepEqual(
                            await addSyndicatedServer(
                                `Bearer test-${index}`,
                                "https://public.example",
                                issuer,
                                `client-${index % 200}`,
                            ),
                            ["https://public.example"],
                        );
                    }),
                );
                // Clients 0 to 55 have two sessions each. The first of them that has not been used lately gives one up.
                assert.equal(listSyndicatedServers("Bearer test-0").length, 1);
                await addSyndicatedServer("Bearer one-more", "https://public.example", issuer, "client-200");
                assert.deepEqual(listSyndicatedServers("Bearer test-1"), []);
                assert.equal(listSyndicatedServers("Bearer one-more").length, 1);
                assert.equal(listSyndicatedServers("Bearer test-0").length, 1);
                assert.equal(listSyndicatedServers("Bearer test-100").length, 1, "A client with one session keeps it");
                await Promise.all(
                    Array.from({ length: MAX_SERVERS_PER_SESSION - 1 }, (_, index) =>
                        addSyndicatedServer("Bearer test-0", `https://extra-${index}.example`, issuer, "client-0"),
                    ),
                );
                await assert.rejects(
                    addSyndicatedServer("Bearer test-0", "https://overflow.example", issuer, "client-0"),
                    /at most/,
                );
                assert.equal(
                    removeSyndicatedServer("Bearer test-0", "https://public.example").length,
                    MAX_SERVERS_PER_SESSION - 1,
                );
                let future = Date.now() + SESSION_TTL_MS + 1;
                const clock = mock.method(Date, "now", () => future);
                try {
                    assert.deepEqual(listSyndicatedServers("Bearer test-2"), []);
                    assert.deepEqual(
                        await addSyndicatedServer("Bearer fresh", "https://public.example", issuer, "client-0"),
                        ["https://public.example"],
                    );
                } finally {
                    future += SESSION_TTL_MS + 1;
                    listSyndicatedServers("Bearer fresh");
                    clock.mock.restore();
                }
            },
            async () => Response.json({ sub: "fixture-user" }),
        );
        return true;
    },
    securitySolanaRpc: async () => {
        const { default: handler } = await import("../../src/pages/api/solana-rpc");
        const rpcUrl = "https://rpc.example/?key=fixture";
        const calls: Array<{ method: string }> = [];
        const state = { offline: false };
        const original = process.env.SOLANA_RPC_URL;
        process.env.SOLANA_RPC_URL = rpcUrl;
        const send = async (body: object, method: "POST" | "GET" = "POST") => {
            const { req, res } = createMocks<NextApiRequest, NextApiResponse>({ method, body });
            await handler(req, res);
            assert(!String(res._getData()).includes("rpc.example"), "The provider's address stays on the server");
            return res;
        };
        const status = { jsonrpc: "2.0", id: "1", method: "getSignatureStatuses", params: [["signature"]] };
        try {
            await withBackend(
                async () => {
                    const answer = await send(status);
                    assert.equal(answer.statusCode, 200);
                    assert.deepEqual(answer._getJSONData(), { jsonrpc: "2.0", id: "1", result: { value: [null] } });
                    assert.deepEqual(calls, [status], "A payment's call is passed on as it is");
                    assert.equal((await send({ ...status, method: "getProgramAccounts" })).statusCode, 400);
                    assert.equal((await send([status, status])).statusCode, 400);
                    assert.equal((await send(status, "GET")).statusCode, 405);
                    assert.equal(calls.length, 1, "Other calls do not reach the provider");
                    state.offline = true;
                    const log = mock.method(console, "error", () => undefined);
                    try {
                        assert.equal((await send(status)).statusCode, 502);
                        assert.equal(log.mock.callCount(), 1);
                        assert(!inspect(log.mock.calls[0].arguments).includes("rpc.example"), "Nor does a log hold it");
                    } finally {
                        log.mock.restore();
                    }
                },
                async (input, init) => {
                    const request = new Request(input, init);
                    assert.equal(request.url, rpcUrl);
                    if (state.offline) {
                        throw new Error("connection refused");
                    }
                    calls.push(await request.json());
                    return Response.json({ jsonrpc: "2.0", id: "1", result: { value: [null] } });
                },
            );
        } finally {
            if (original === undefined) {
                delete process.env.SOLANA_RPC_URL;
            } else {
                process.env.SOLANA_RPC_URL = original;
            }
        }
        return true;
    },
    securityConcurrency: async () => {
        const releases = await Promise.all(
            Array.from({ length: MAX_ACTIVE_REQUESTS }, (_, index) => acquireRequestSlot(`client-${index % 2}`)),
        );
        try {
            assert(releases.every(Boolean));
            assert.equal(await acquireRequestSlot("client-2"), null);
        } finally {
            releases.forEach((release) => {
                release?.();
                release?.();
            });
        }
        const release = await acquireRequestSlot("client-2");
        assert(release);
        release();
        return true;
    },
    securityClientConcurrency: async () => {
        const address = (remoteAddress: string) => getClientRateLimitKey({ headers: {}, socket: { remoteAddress } });
        const acquireMany = (clientKey: string) =>
            Promise.all(Array.from({ length: MAX_ACTIVE_REQUESTS }, () => acquireRequestSlot(clientKey)));
        const busy = await acquireMany(address("192.0.2.20"));
        const other = await acquireRequestSlot(address("192.0.2.21"));
        try {
            assert.equal(busy.filter(Boolean).length, MAX_ACTIVE_REQUESTS_PER_CLIENT);
            assert(other, "Another client still finds a free place");
            busy.find(Boolean)?.();
            const next = await acquireRequestSlot(address("192.0.2.20"));
            assert(next, "A finished request frees the client's place");
            next();
        } finally {
            [...busy, other].forEach((release) => release?.());
        }
        const network = await Promise.all(["2001:db8:9:1::1", "2001:db8:9:2::1"].map((ip) => acquireMany(address(ip))));
        assert.equal(network.flat().filter(Boolean).length, MAX_ACTIVE_REQUESTS_PER_CLIENT, "One IPv6 network counts once");
        network.flat().forEach((release) => release?.());
        return true;
    },
};
