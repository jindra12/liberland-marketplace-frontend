/* eslint-disable import/no-default-export */
import type { NextApiRequest, NextApiResponse } from "next";
import { checkSolanaRpcLimit, getClientRateLimitKey } from "../../server/security/rateLimits";
import { publicBackendFetch } from "../../server/security/utils";
import { solanaRpcRequestSchema } from "../../server/solanaRpc/schema";

const sendError = (response: NextApiResponse, status: number, code: number, message: string) => {
    response.status(status).json({ jsonrpc: "2.0", error: { code, message }, id: null });
};

/** Passes a payment's Solana calls on to the RPC provider, whose address holds a key and stays on the server. */
const handler = async (request: NextApiRequest, response: NextApiResponse) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    if (request.method !== "POST") {
        response.setHeader("Allow", "POST");
        sendError(response, 405, -32600, "Use POST with one JSON-RPC request.");
        return;
    }
    const retryAfter = await checkSolanaRpcLimit(getClientRateLimitKey(request));
    if (retryAfter) {
        response.setHeader("Retry-After", String(retryAfter));
        sendError(response, 429, -32005, `Too many Solana requests. Retry in ${retryAfter} seconds.`);
        return;
    }
    const rpcRequest = solanaRpcRequestSchema.safeParse(request.body);
    if (!rpcRequest.success) {
        sendError(response, 400, -32600, "Only the Solana calls that marketplace payments use are available here.");
        return;
    }
    // The last one is filled in by next.config.js when the server code is built.
    const rpcUrl = process.env.SOLANA_RPC_URL || process.env.REACT_APP_HELIUS || process.env.BUILD_SOLANA_RPC_URL;
    if (!rpcUrl) {
        sendError(response, 503, -32603, "Solana payments are not configured.");
        return;
    }
    try {
        const answer = await publicBackendFetch(rpcUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(rpcRequest.data),
        });
        const body = await answer.text();
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.status(answer.status).send(body);
    } catch (error) {
        // The error itself also holds the provider's address.
        console.error("Solana RPC request failed", error instanceof Error ? error.message : "Unknown error");
        sendError(response, 502, -32603, "The Solana network is temporarily unavailable. Retry shortly.");
    }
};

export const config = { api: { bodyParser: { sizeLimit: "16kb" } } };

export default handler;
