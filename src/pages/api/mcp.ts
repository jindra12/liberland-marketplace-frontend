import type { NextApiRequest, NextApiResponse } from "next";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
    getMcpBackendUrl,
    isMcpAuthenticationRequired,
    sendMcpAuthorizationChallenge,
} from "../../mcp/auth";
import { verifyBackendAuthorization } from "../../mcp/authorization";
import { countExtraMessages, readMcpBody, sendMcpRequestError } from "../../mcp/requestBody/utils";
import { createNswapMcpServer } from "../../mcp/server";
import { McpRequestError } from "../../mcp/types";
import { REQUEST_TIMEOUT_MS } from "../../server/security/constants";
import { acquireNotificationSlot, acquireRequestSlot } from "../../server/security/limits";
import { checkRequestLimit, getClientRateLimitKey } from "../../server/security/rateLimits";

const handler = async (request: NextApiRequest, response: NextApiResponse): Promise<void> => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    response.setHeader(
        "Access-Control-Allow-Headers",
        "Authorization, Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID",
    );
    response.setHeader(
        "Access-Control-Expose-Headers",
        "WWW-Authenticate, MCP-Session-Id, MCP-Protocol-Version, Retry-After",
    );
    response.setHeader("Cache-Control", "no-store");
    if (request.method === "OPTIONS") {
        response.status(204).end();
        return;
    }
    if (request.method !== "POST" && request.method !== "GET" && request.method !== "DELETE") {
        response.setHeader("Allow", "GET, POST, DELETE, OPTIONS");
        response.status(405).json({ error: "Method not allowed." });
        return;
    }

    const authorization = typeof request.headers.authorization === "string" ? request.headers.authorization : undefined;
    const clientKey = getClientRateLimitKey(request);
    const retryAfter = await checkRequestLimit(clientKey);
    if (retryAfter) {
        response.setHeader("Retry-After", String(retryAfter));
        response.status(429).json({ error: "MCP request limit reached. Please retry later." });
        return;
    }

    let backendUrl: string | null;
    try {
        backendUrl = getMcpBackendUrl(request);
    } catch (error) {
        response.status(400).json({ error: error instanceof Error ? error.message : "Invalid backend URL." });
        return;
    }
    if (isMcpAuthenticationRequired(request) && !authorization) {
        sendMcpAuthorizationChallenge(response, backendUrl);
        return;
    }

    let body: unknown;
    try {
        body = await readMcpBody(request);
        const extraMessages = countExtraMessages(body);
        const batchRetryAfter = extraMessages ? await checkRequestLimit(clientKey, extraMessages) : 0;
        if (batchRetryAfter) {
            response.setHeader("Retry-After", String(batchRetryAfter));
            throw new McpRequestError(429, -32000, "MCP request limit reached: each message of a batch counts as a request.");
        }
    } catch (error) {
        if (!(error instanceof McpRequestError)) {
            console.error("MCP request body could not be read", error);
        }
        sendMcpRequestError(
            response,
            error instanceof McpRequestError ? error : new McpRequestError(400, -32000, "The request body is unreadable."),
        );
        return;
    }

    const release = await (request.method === "GET" ? acquireNotificationSlot(clientKey) : acquireRequestSlot(clientKey));
    if (!release) {
        response.setHeader("Retry-After", "5");
        response.status(429).json({ error: "Too many active MCP requests. Please retry shortly." });
        return;
    }
    // Every answer ends in "close", and so does a client that leaves, even during the login check below.
    response.once("close", release);
    if (authorization) {
        try {
            if (!backendUrl || !(await verifyBackendAuthorization(authorization, backendUrl))) {
                release();
                sendMcpAuthorizationChallenge(response, backendUrl);
                return;
            }
        } catch (error) {
            release();
            console.error("MCP authentication verification failed", error);
            response.status(502).json({ error: "The authentication backend is temporarily unavailable." });
            return;
        }
    }
    if (response.closed) {
        release();
        return;
    }
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]);
    const selectedServerUrl = backendUrl;
    const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
    });
    const server = createNswapMcpServer(authorization, selectedServerUrl, clientKey, signal);

    const onTimeout = () => {
        if (!response.writableEnded) {
            response.status(408).end();
        }
        request.destroy();
    };
    signal.addEventListener("abort", onTimeout, { once: true });

    response.once("close", async () => {
        signal.removeEventListener("abort", onTimeout);
        controller.abort();
        try {
            await server.close();
        } catch (error) {
            console.error(error);
        }
    });
    try {
        await server.connect(transport);
        await transport.handleRequest(request, response, body);
    } catch (error) {
        release();
        console.error(error);
        if (!response.headersSent) {
            response.status(500).json({ error: "MCP request failed." });
        } else {
            response.end();
        }
    }
};

export const config = { api: { bodyParser: false } };

// Next Pages API routes require a default handler export.
// eslint-disable-next-line import/no-default-export
export default handler;
