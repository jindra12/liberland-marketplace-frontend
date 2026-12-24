import type { NextApiRequest, NextApiResponse } from "next";
import { MAX_BATCH_MESSAGES, MAX_REQUEST_BYTES, REQUEST_BODY_TIMEOUT_MS } from "../../server/security/constants";
import { McpRequestError } from "../types";

const readBytes = (request: NextApiRequest): Promise<Buffer> =>
    new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        const received = { bytes: 0 };
        const timer = setTimeout(() => {
            stop(new McpRequestError(408, -32000, "The request body took too long to arrive."));
        }, REQUEST_BODY_TIMEOUT_MS);
        const onData = (chunk: Buffer) => {
            received.bytes += chunk.length;
            if (received.bytes > MAX_REQUEST_BYTES) {
                stop(new McpRequestError(413, -32000, `The request body must not exceed ${MAX_REQUEST_BYTES} bytes.`));
                return;
            }
            chunks.push(chunk);
        };
        const onClose = () => stop(new McpRequestError(400, -32000, "The request ended before its body arrived."));
        const stop = (error: Error) => {
            clearTimeout(timer);
            request.off("data", onData);
            request.pause();
            reject(error);
        };
        request.on("data", onData);
        request.once("error", stop);
        request.once("close", onClose);
        request.once("end", () => {
            clearTimeout(timer);
            request.off("close", onClose);
            resolve(Buffer.concat(chunks));
        });
    });

/** How many messages a body has beyond the one that its HTTP request already counts for. */
export const countExtraMessages = (body: unknown): number => {
    const messages = Array.isArray(body) ? body.length : 1;
    if (messages > MAX_BATCH_MESSAGES) {
        throw new McpRequestError(
            400,
            -32600,
            `A batch may have at most ${MAX_BATCH_MESSAGES} messages. Send the others in further requests.`,
        );
    }
    return Math.max(0, messages - 1);
};

/** Reads the JSON-RPC body of a request. It arrives before the request takes a place, so a slow upload holds none. */
export const readMcpBody = async (request: NextApiRequest): Promise<unknown> => {
    if (request.method !== "POST" || request.body !== undefined) {
        return request.body;
    }
    const body = await readBytes(request);
    try {
        return JSON.parse(body.toString("utf8"));
    } catch {
        throw new McpRequestError(400, -32700, "Parse error: Invalid JSON");
    }
};

export const sendMcpRequestError = (response: NextApiResponse, error: McpRequestError): void => {
    // The rest of a refused body is not read, so the connection cannot serve another request.
    response.setHeader("Connection", "close");
    response.status(error.status).json({ jsonrpc: "2.0", error: { code: error.code, message: error.message }, id: null });
};
