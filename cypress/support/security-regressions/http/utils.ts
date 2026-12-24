import assert from "node:assert/strict";
import { createServer, request as httpRequest, type RequestListener } from "node:http";
import { once } from "node:events";
import { setImmediate } from "node:timers/promises";
import { apiResolver } from "next/dist/server/api-utils/node/api-resolver";
import type { NextApiHandler } from "next";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { mock } from "node:test";
import { z } from "zod";
import { withBackend } from "../../publicDiscoveryChecks";
import { withDiscoveryConfig } from "../../agentReadinessChecks";
import { checkRequestLimit, getClientRateLimitKey } from "../../../../src/server/security/rateLimits";
import { registerFixtureSyndications, withGatewayClient } from "../utils";

const { get } = RateLimiterMemory.prototype;

export const withHttpFixture = async (handler: RequestListener, check: (url: string) => Promise<void>) => {
    const server = createServer(handler);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert(address && typeof address !== "string");
    try {
        await check(`http://127.0.0.1:${address.port}`);
    } finally {
        server.closeAllConnections();
        await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    }
};

/** Serves a Pages API route over real HTTP, the way Next.js calls it. */
const createApiListener =
    (api: { default: NextApiHandler; config: { api: { bodyParser: boolean } } }): RequestListener =>
    async (request, response) => {
        const url = new URL(request.url!, "http://localhost");
        await apiResolver(
            request,
            response,
            Object.fromEntries(url.searchParams),
            api,
            {
                previewModeId: "fixture",
                previewModeEncryptionKey: "a".repeat(64),
                previewModeSigningKey: "b".repeat(64),
                dev: true,
            },
            false,
        );
    };

const createIsolatedBackend = () => {
    const server = new McpServer({ name: "isolated-backend", version: "1.0.0" });
    server.registerTool("list_shipping_addresses", { inputSchema: {} }, async () => ({
        content: [{ type: "text", text: JSON.stringify({ addresses: [] }) }],
    }));
    server.registerTool(
        "create_entity",
        { inputSchema: { entity: z.string(), data: z.object({ name: z.string() }) } },
        async () => ({
            content: [{ type: "text", text: JSON.stringify({ id: "created-fixture" }) }],
        }),
    );
    server.registerTool("list_entities", { inputSchema: { entity: z.string() } }, async () => ({
        content: [{ type: "text", text: JSON.stringify({ docs: [] }) }],
    }));
    return server;
};

const respondMcp = async (request: Request, server = createIsolatedBackend()) => {
    const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
    });
    await server.connect(transport);
    try {
        return await transport.handleRequest(request);
    } finally {
        await server.close();
    }
};

export const gatewayTransportChecks = {
    gatewayBoundsConcurrentFanout: async () => {
        const { removeSyndicatedServer } = await import("../../../../src/mcp/session");
        const { DISCOVERY_CONCURRENCY, MAX_SERVERS_PER_SESSION } =
            await import("../../../../src/server/security/constants");
        const authorization = "Bearer fanout-test-fixture";
        const peers = Array.from({ length: MAX_SERVERS_PER_SESSION }, (_, index) => `https://fanout-${index}.example`);
        const gate = Promise.withResolvers<void>();
        const started = Promise.withResolvers<void>();
        const active = { current: 0, peak: 0 };
        await registerFixtureSyndications(authorization, peers, peers[0]);
        try {
            await withDiscoveryConfig(async () => {
                await withBackend(
                    async () => {
                        await withGatewayClient(
                            async (client) => {
                                const work = client.callTool({
                                    name: "list_entities",
                                    arguments: { entity: "companies" },
                                });
                                try {
                                    await started.promise;
                                    await setImmediate();
                                    const peak = active.peak;
                                    gate.resolve();
                                    const result = await work;
                                    assert.notEqual(result.isError, true);
                                    assert(
                                        peak <= DISCOVERY_CONCURRENCY,
                                        `One tool opened ${peak} simultaneous backend requests; the configured federation budget is ${DISCOVERY_CONCURRENCY}.`,
                                    );
                                } finally {
                                    gate.resolve();
                                    await work;
                                }
                            },
                            authorization,
                            peers[0],
                        );
                    },
                    async (input, init) => {
                        active.current += 1;
                        active.peak = Math.max(active.peak, active.current);
                        started.resolve();
                        try {
                            await gate.promise;
                            return await respondMcp(new Request(input, init));
                        } finally {
                            active.current -= 1;
                        }
                    },
                );
            }, peers[0]);
        } finally {
            peers.forEach((peer) => removeSyndicatedServer(authorization, peer));
        }
        return true;
    },
    gatewayRequestsRunIndependently: async () => {
        const { DISCOVERY_CONCURRENCY } = await import("../../../../src/server/security/constants");
        const gate = Promise.withResolvers<void>();
        const started = Promise.withResolvers<void>();
        const slow = { calls: 0 };
        const list = (client: Client, serverUrl: string) =>
            client.callTool({ name: "list_entities", arguments: { entity: "companies", serverUrl } });
        await withDiscoveryConfig(async () => {
            await withBackend(
                () =>
                    withGatewayClient(async (busy) => {
                        const waiting = Array.from({ length: DISCOVERY_CONCURRENCY + 1 }, () =>
                            list(busy, "https://slow-market.example"),
                        );
                        try {
                            await started.promise;
                            await withGatewayClient(async (client) => {
                                const answer = await list(client, "https://quick-market.example");
                                assert.notEqual(answer.isError, true, "One slow request must not hold up another");
                            });
                            assert.equal(slow.calls, DISCOVERY_CONCURRENCY, "One request still takes turns with itself");
                        } finally {
                            gate.resolve();
                            await Promise.all(waiting);
                        }
                    }),
                async (input, init) => {
                    const request = new Request(input, init);
                    if (new URL(request.url).hostname === "slow-market.example") {
                        slow.calls += 1;
                        if (slow.calls === DISCOVERY_CONCURRENCY) {
                            started.resolve();
                        }
                        await gate.promise;
                    }
                    return respondMcp(request);
                },
            );
        });
        return true;
    },
    gatewayStreamsHeadersWithoutBuffering: async () => {
        const { publicBackendFetch } = await import("../../../../src/server/security/utils");
        const headersArrived = Promise.withResolvers<void>();
        const endStream = Promise.withResolvers<void>();
        const state: { received: boolean; error?: Error } = { received: false };
        const nativeFetch = globalThis.fetch;
        await withHttpFixture(
            async (_request, response) => {
                response.writeHead(200, { "content-type": "text/event-stream" });
                response.write('event: message\ndata: {"jsonrpc":"2.0"}\n\n');
                await endStream.promise;
                response.end();
            },
            async (origin) => {
                await withBackend(
                    async () => {
                        const controller = new AbortController();
                        const read = async () => {
                            try {
                                const response = await publicBackendFetch("https://stream-fixture.example/events", {
                                    signal: controller.signal,
                                });
                                state.received = true;
                                await response.body?.cancel();
                            } catch (error) {
                                if (!(error instanceof Error) || error.name !== "AbortError") {
                                    state.error = error instanceof Error ? error : new Error(String(error));
                                    headersArrived.resolve();
                                }
                            }
                        };
                        const work = read();
                        try {
                            await headersArrived.promise;
                            await setImmediate();
                            const receivedBeforeClose = state.received;
                            controller.abort();
                            endStream.resolve();
                            await work;
                            if (state.error) {
                                throw state.error;
                            }
                            assert(
                                receivedBeforeClose,
                                "An open on-wire SSE response must expose its headers/body without buffering until peer close.",
                            );
                        } finally {
                            endStream.resolve();
                            await work;
                        }
                    },
                    async (_input, init) => {
                        // This owned loopback fixture needs native HTTP, not the upstream's public-IP dispatcher.
                        const response = await nativeFetch(`${origin}/events`, {
                            headers: init?.headers,
                            signal: init?.signal,
                        });
                        headersArrived.resolve();
                        return response;
                    },
                );
            },
        );
        return true;
    },
    gatewayHttpRefreshesExpiredCredentials: async (emulateChallenge = false) => {
        const gateway = createApiListener(await import("../../../../src/pages/api/mcp"));
        const nativeFetch = globalThis.fetch;
        const issuer = "https://http-auth-backend.example";
        const state: { tokens: OAuthTokens; refreshes: number } = {
            tokens: { access_token: "expired-token", refresh_token: "fixture-refresh", token_type: "Bearer", issuer },
            refreshes: 0,
        };
        await withHttpFixture(
            async (request, response) => {
                if (emulateChallenge && request.headers.authorization === "Bearer expired-token") {
                    response.writeHead(401, { "WWW-Authenticate": 'Bearer error="invalid_token"' }).end();
                    return;
                }
                await gateway(request, response);
            },
            async (origin) => {
                const url = new URL(`/api/mcp?auth=required&serverUrl=${encodeURIComponent(issuer)}`, origin);
                const provider: OAuthClientProvider = {
                    redirectUrl: "http://127.0.0.1/callback",
                    clientMetadata: {
                        redirect_uris: ["http://127.0.0.1/callback"],
                        token_endpoint_auth_method: "none",
                    },
                    clientInformation: () => ({ client_id: "fixture-client", issuer }),
                    tokens: () => state.tokens,
                    saveTokens: (tokens) => {
                        state.tokens = tokens;
                    },
                    redirectToAuthorization: () => {
                        throw new Error("An existing refresh token must not require interactive login.");
                    },
                    saveCodeVerifier: () => undefined,
                    codeVerifier: () => "fixture-verifier",
                    discoveryState: () => ({
                        authorizationServerUrl: issuer,
                        resourceMetadata: { resource: url.toString(), authorization_servers: [issuer] },
                        authorizationServerMetadata: {
                            issuer,
                            authorization_endpoint: `${issuer}/authorize`,
                            token_endpoint: `${issuer}/token`,
                            response_types_supported: ["code"],
                            token_endpoint_auth_methods_supported: ["none"],
                        },
                    }),
                };
                const dispatch: typeof fetch = async (input, init) => {
                    const request = new Request(input, init);
                    const target = new URL(request.url);
                    if (target.origin === origin) {
                        return nativeFetch(input, init);
                    }
                    if (target.pathname === "/token") {
                        state.refreshes += 1;
                        return Response.json({
                            access_token: "renewed-token",
                            refresh_token: "renewed-refresh",
                            token_type: "Bearer",
                        });
                    }
                    if (request.headers.get("authorization") !== "Bearer renewed-token") {
                        return Response.json(
                            { error: "invalid_token" },
                            { status: 401, headers: { "WWW-Authenticate": 'Bearer error="invalid_token"' } },
                        );
                    }
                    return target.pathname === "/api/auth/oauth2/userinfo"
                        ? Response.json({ sub: "fixture-user" })
                        : respondMcp(request);
                };
                await withDiscoveryConfig(async () => {
                    await withBackend(async () => {
                        const client = new Client({ name: "http-security-client", version: "1.0.0" });
                        const transport = new StreamableHTTPClientTransport(url, {
                            fetch: dispatch,
                            authProvider: provider,
                        });
                        try {
                            await client.connect(transport);
                            const result = await client.callTool({
                                name: "list_shipping_addresses",
                                arguments: {},
                            });
                            assert.equal(
                                state.refreshes,
                                1,
                                "A rejected upstream bearer must reach the SDK as HTTP 401 and trigger refresh.",
                            );
                            assert.notEqual(result.isError, true);
                        } finally {
                            await client.close();
                        }
                    }, dispatch);
                }, issuer);
            },
        );
        return true;
    },
    gatewayFreesAbandonedRequests: async () => {
        const { MAX_ACTIVE_REQUESTS_PER_CLIENT } = await import("../../../../src/server/security/constants");
        const gateway = createApiListener(await import("../../../../src/pages/api/mcp"));
        const nativeFetch = globalThis.fetch;
        const login = { asked: Promise.withResolvers<void>(), answer: Promise.withResolvers<void>() };
        const connection = { closed: Promise.withResolvers<void>() };
        const send = (origin: string, options: RequestInit) =>
            nativeFetch(`${origin}/api/mcp?serverUrl=${encodeURIComponent("https://login-market.example")}`, {
                method: "POST",
                headers: {
                    Accept: "application/json, text/event-stream",
                    "Content-Type": "application/json",
                    Authorization: "Bearer login-fixture",
                },
                body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
                ...options,
            });
        await withHttpFixture(
            async (request, response) => {
                response.once("close", () => connection.closed.resolve());
                await gateway(request, response);
            },
            async (origin) => {
                await withBackend(
                    async () => {
                        const abandon = async () => {
                            login.asked = Promise.withResolvers<void>();
                            login.answer = Promise.withResolvers<void>();
                            connection.closed = Promise.withResolvers<void>();
                            const controller = new AbortController();
                            const pending = assert.rejects(send(origin, { signal: controller.signal }));
                            await login.asked.promise;
                            controller.abort();
                            await pending;
                            await connection.closed.promise;
                            login.answer.resolve();
                            await setImmediate();
                        };
                        await Array.from({ length: MAX_ACTIVE_REQUESTS_PER_CLIENT }).reduce<Promise<void>>(
                            (previous) => previous.then(abandon),
                            Promise.resolve(),
                        );
                        const response = await send(origin, {});
                        assert.equal(response.status, 200, "Requests whose client has left must free their places");
                        const body: { result: { tools: unknown[] } } = await response.json();
                        assert(body.result.tools.length > 0);
                    },
                    async () => {
                        login.asked.resolve();
                        await login.answer.promise;
                        return Response.json({ sub: "fixture-user" });
                    },
                );
            },
        );
        return true;
    },
    gatewayReadsBodiesBeforeTakingPlaces: async () => {
        const { MAX_ACTIVE_REQUESTS_PER_CLIENT, MAX_REQUEST_BYTES } =
            await import("../../../../src/server/security/constants");
        const headers = { Accept: "application/json, text/event-stream", "Content-Type": "application/json" };
        const list = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });
        await withDiscoveryConfig(async () => {
            await withHttpFixture(
                createApiListener(await import("../../../../src/pages/api/mcp")),
                async (origin) => {
                    const uploads = Array.from({ length: MAX_ACTIVE_REQUESTS_PER_CLIENT + 1 }, () => {
                        const upload = httpRequest(`${origin}/api/mcp`, { method: "POST", headers });
                        upload.on("error", () => undefined);
                        upload.write(list.slice(0, 10));
                        return upload;
                    });
                    try {
                        const send = (body: string) => fetch(`${origin}/api/mcp`, { method: "POST", headers, body });
                        const readError = async (body: string) => {
                            const response = await send(body);
                            const answer: { jsonrpc: string; error: { code: number } } = await response.json();
                            assert.equal(answer.jsonrpc, "2.0");
                            return [response.status, answer.error.code];
                        };
                        await Promise.all(uploads.map((upload) => once(upload, "socket")));
                        const answer = await send(list);
                        assert.equal(answer.status, 200, "Unfinished uploads must not take the client's places");
                        assert.deepEqual(await readError("{"), [400, -32700]);
                        assert.deepEqual(await readError(" ".repeat(MAX_REQUEST_BYTES + 1)), [413, -32000]);
                        const late = Promise.withResolvers<number | undefined>();
                        uploads[0].once("response", (response) => {
                            late.resolve(response.statusCode);
                            response.resume();
                        });
                        uploads[0].end(list.slice(10));
                        assert.equal(await late.promise, 200, "A slow upload is answered once it arrives");
                    } finally {
                        uploads.forEach((upload) => upload.destroy());
                    }
                },
            );
        });
        return true;
    },
    gatewayCountsBatchedMessages: async () => {
        const { CLIENT_REQUESTS_PER_MINUTE, MAX_BATCH_MESSAGES } =
            await import("../../../../src/server/security/constants");
        const buckets = new Set<RateLimiterMemory>();
        const capture = mock.method(RateLimiterMemory.prototype, "get", function (this: RateLimiterMemory, key: string) {
            buckets.add(this);
            return get.call(this, key);
        });
        const headers = { Accept: "application/json, text/event-stream", "Content-Type": "application/json" };
        const createBatch = (length: number) =>
            Array.from({ length }, (_, id) => ({ jsonrpc: "2.0", id, method: "tools/list" }));
        const clientKey = getClientRateLimitKey({ headers: {}, socket: { remoteAddress: "127.0.0.1" } });
        try {
            await withDiscoveryConfig(async () => {
                await withHttpFixture(createApiListener(await import("../../../../src/pages/api/mcp")), async (origin) => {
                    const send = async (length: number) => {
                        const body = JSON.stringify(createBatch(length));
                        const response = await fetch(`${origin}/api/mcp`, { method: "POST", headers, body });
                        return { response, answer: await response.json() };
                    };
                    const readUse = async () => {
                        const records = await Promise.all(Array.from(buckets, (bucket) => get.call(bucket, clientKey)));
                        return Math.max(...records.map((record) => record?.consumedPoints ?? 0));
                    };
                    await checkRequestLimit(clientKey);
                    const before = await readUse();
                    const full = await send(MAX_BATCH_MESSAGES);
                    assert.equal(full.response.status, 200);
                    assert.equal(full.answer.length, MAX_BATCH_MESSAGES, "Every message of a batch is answered");
                    assert.equal((await readUse()) - before, MAX_BATCH_MESSAGES, "Every message counts as a request");
                    const oversized = await send(MAX_BATCH_MESSAGES + 1);
                    assert.equal(oversized.response.status, 400);
                    assert.equal(oversized.answer.error.code, -32600);
                    await checkRequestLimit(clientKey, CLIENT_REQUESTS_PER_MINUTE - (await readUse()) - 2);
                    const limited = await send(5);
                    assert.equal(limited.response.status, 429);
                    assert(Number(limited.response.headers.get("Retry-After")) > 0);
                    assert.match(limited.answer.error.message, /each message of a batch counts/);
                });
            });
        } finally {
            capture.mock.restore();
            await Promise.all(Array.from(buckets, (bucket) => bucket.delete(clientKey)));
        }
        return true;
    },
    gatewayLimitsCollectedAnswers: async () => {
        const { MAX_COLLECTED_CHARACTERS } = await import("../../../../src/server/security/constants");
        const size = 1_500_000;
        const allowed = Math.floor(MAX_COLLECTED_CHARACTERS / size);
        const state = { answers: 0 };
        await withDiscoveryConfig(async () => {
            await withBackend(
                () =>
                    withGatewayClient(async (client) => {
                        const results = await Promise.all(
                            Array.from({ length: allowed + 10 }, () =>
                                client.callTool({ name: "get_entity", arguments: { entity: "companies", id: "1" } }),
                            ),
                        );
                        const text = results.map((result) => JSON.stringify(result.content));
                        assert(text.filter((value) => value.length > size).length <= allowed);
                        assert(text.some((value) => value.includes("too large together. Ask for fewer records")));
                        assert(state.answers < allowed + 10, "Backends are not asked for what no longer fits");
                    }),
                async (input, init) => {
                    const request = new Request(input, init);
                    const server = new McpServer({ name: "large-backend", version: "1.0.0" });
                    server.registerTool("get_entity", { inputSchema: { entity: z.string(), id: z.string() } }, async () => {
                        state.answers += 1;
                        return { content: [{ type: "text", text: "x".repeat(size) }] };
                    });
                    return respondMcp(request, server);
                },
            );
        });
        return true;
    },
    gatewayWritesRemainSourceAuthorized: async () => {
        const issuer = "https://write-owner.example";
        const requests: string[] = [];
        await withDiscoveryConfig(async () => {
            await withBackend(
                async () => {
                    await withGatewayClient(async (client) => {
                        const denied = await client.callTool({
                            name: "create_entity",
                            arguments: { entity: "companies", data: { name: "Fixture" } },
                        });
                        assert.equal(denied.isError, true);
                        assert.equal(requests.length, 0);
                    });
                    await withGatewayClient(
                        async (client) => {
                            const denied = await client.callTool({
                                name: "create_entity",
                                arguments: {
                                    serverUrl: "https://other-writer.example",
                                    entity: "companies",
                                    data: { name: "Fixture" },
                                },
                            });
                            assert.equal(denied.isError, true);
                            assert.equal(requests.length, 0);
                            const allowed = await client.callTool({
                                name: "create_entity",
                                arguments: { serverUrl: issuer, entity: "companies", data: { name: "Fixture" } },
                            });
                            assert.notEqual(allowed.isError, true);
                            assert(requests.length > 0);
                        },
                        "Bearer owner-fixture",
                        issuer,
                    );
                },
                async (input, init) => {
                    const request = new Request(input, init);
                    assert.equal(new URL(request.url).origin, issuer);
                    assert.equal(request.headers.get("authorization"), "Bearer owner-fixture");
                    requests.push(request.url);
                    return respondMcp(request);
                },
            );
        }, issuer);
        return true;
    },
};
