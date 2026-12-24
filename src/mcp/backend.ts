import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { normalizePublicBackendUrl, publicBackendFetch } from "../server/security/utils";
import { BACKEND_TIMEOUT_MS, MAX_COLLECTED_CHARACTERS } from "../server/security/constants";
import type { BackendAuthorization } from "./types";
import { Semaphore } from "async-mutex";
import { DISCOVERY_CONCURRENCY } from "../server/security/constants";
import { queryBackendRag } from "../server/ragUtils";

type BackendUse = { slots: Semaphore; collectedCharacters: number };

const backendUses = new WeakMap<AbortSignal, BackendUse>();

/**
 * The backend calls of one request, known by its deadline, take turns and share one size limit; other requests
 * never wait for them.
 */
const getBackendUse = (signal: AbortSignal): BackendUse => {
    const existing = backendUses.get(signal);
    if (existing) {
        return existing;
    }
    const use = { slots: new Semaphore(DISCOVERY_CONCURRENCY), collectedCharacters: 0 };
    backendUses.set(signal, use);
    return use;
};

const requireCollectionSpace = (use: BackendUse): void => {
    if (use.collectedCharacters > MAX_COLLECTED_CHARACTERS) {
        throw new Error("The answers to this request are too large together. Ask for fewer records or backends at once.");
    }
};

export const normalizeBackendUrl = (value: string): string => {
    return normalizePublicBackendUrl(value);
};

export const authorizationForBackend = (
    authorization: BackendAuthorization | undefined,
    serverUrl: string,
): string | undefined => {
    return authorization && normalizeBackendUrl(authorization.serverUrl) === normalizeBackendUrl(serverUrl)
        ? authorization.value
        : undefined;
};

export const callBackendTool = async (
    serverUrl: string,
    authorization: BackendAuthorization | undefined,
    toolName: string,
    argumentsValue: Record<string, unknown>,
    signal: AbortSignal,
): Promise<unknown> => {
    const use = getBackendUse(signal);
    return use.slots.runExclusive(async () => {
        signal.throwIfAborted();
        requireCollectionSpace(use);
        const token = authorizationForBackend(authorization, serverUrl);
        const transport = new StreamableHTTPClientTransport(new URL(`${normalizeBackendUrl(serverUrl)}/api/mcp`), {
            requestInit: { headers: token ? { Authorization: token } : undefined, signal },
            fetch: publicBackendFetch,
        });
        const client = new Client({ name: "nswap-mcp-gateway", version: "1.0.0" });

        try {
            await client.connect(transport);
            const result = (await client.callTool({ name: toolName, arguments: argumentsValue }, undefined, {
                timeout: BACKEND_TIMEOUT_MS,
                signal,
            })) as {
                isError?: boolean;
                content: Array<{ type: string; text?: string }>;
                structuredContent?: unknown;
            };

            use.collectedCharacters += JSON.stringify(result).length;
            requireCollectionSpace(use);

            if (result.isError) {
                throw new Error(
                    result.content
                        .map((item) => (item.type === "text" ? item.text : "Backend MCP tool failed."))
                        .join("\n"),
                );
            }

            const hasTextContent = result.content.some((item) => item.type === "text" && item.text);

            return hasTextContent ? result.content : (result.structuredContent ?? result.content);
        } finally {
            await client.close();
        }
    });
};

type McpTextContent = { type: "text"; text?: string };

export const parseBackendToolResult = <T>(value: unknown): T => {
    if (Array.isArray(value)) {
        const textContent = value.find((item: McpTextContent) => item.type === "text" && item.text);
        if (textContent?.text) return JSON.parse(textContent.text) as T;
    }
    return value as T;
};

export const searchBackendRag = async (
    serverUrl: string,
    authorization: BackendAuthorization | undefined,
    query: string,
    limit?: number,
    signal?: AbortSignal,
): Promise<unknown> => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const token = authorizationForBackend(authorization, serverUrl);
    if (token) {
        headers.Authorization = token;
    }
    return queryBackendRag(normalizeBackendUrl(serverUrl), query, limit, headers, signal);
};
