import { randomUUID } from "node:crypto";
import { AgentCard, Message, Role } from "@a2a-js/sdk";
import { AgentEvent, DefaultRequestHandler, InMemoryTaskStore, JsonRpcTransportHandler } from "@a2a-js/sdk/server";
import type { AgentExecutor } from "@a2a-js/sdk/server";
import { RequestMalformedError, UnsupportedOperationError } from "@a2a-js/sdk/errors";
import { buildSiteUrl } from "../../siteUrl";
import { tribeSearchSchema } from "../../tribeSearch/utils";
import { fetchTribeSearchResult } from "../tribeSearch/utils";
import { buildTribeJsonResponse } from "../tribeSearch/results/utils";
import { trackTribeSearch } from "../searchTracking";

export const buildSearchAgentCard = (): AgentCard =>
    AgentCard.fromJSON({
        name: "Nswap public marketplace search",
        description:
            "Read-only, source-qualified tribe and service lookup. Send a structured data part with entity, tribe or tribeId, optional q, serverUrl, page and limit. No writes, private account data, payment or autonomous transactions are supported here; use OAuth MCP for user-authorized account actions.",
        version: "1.0.0",
        documentationUrl: buildSiteUrl("/openapi.json"),
        supportedInterfaces: [{ url: buildSiteUrl("/api/a2a"), protocolBinding: "JSONRPC", protocolVersion: "1.0" }],
        capabilities: { streaming: false, pushNotifications: false },
        defaultInputModes: ["application/json"],
        defaultOutputModes: ["application/json"],
        skills: [
            {
                id: "tribe-search",
                name: "Find a tribe's marketplace records",
                description:
                    "Authoritative tribe filtering, allied tribes included, followed by lexical service matching over actual company and related-product descriptions. Every result is the tribe's; via names the ally it comes through. Data fields match GET /api/search/tribe. Preserve source URLs and follow links.next for continuation.",
                tags: ["companies", "products", "jobs", "tribes", "search"],
                examples: [JSON.stringify({ entity: "companies", tribe: "Liberland", q: "web development" })],
                inputModes: ["application/json"],
                outputModes: ["application/json"],
            },
        ],
    });

/** `clientKey` is the caller's rate-limit key, so the search demand report counts each agent once. */
const createExecutor = (clientKey: string): AgentExecutor => ({
    execute: async (context, events) => {
        const part = context.userMessage.parts.find((candidate) => candidate.content?.$case === "data");
        if (!part || part.content?.$case !== "data") {
            throw new RequestMalformedError({
                message: "Send a data part containing entity and tribe or tribeId; see the agent card.",
            });
        }
        const input = tribeSearchSchema.safeParse(part.content.value);
        if (!input.success) {
            throw new RequestMalformedError({ message: input.error.message });
        }
        const search = await fetchTribeSearchResult(input.data);
        await trackTribeSearch(search, { source: "a2a", tool: "tribe-search", clientKey });
        const result = buildTribeJsonResponse(search);
        events.publish(
            AgentEvent.message(
                Message.fromJSON({
                    messageId: randomUUID(),
                    contextId: context.contextId,
                    role: Role.ROLE_AGENT,
                    parts: [{ data: result, mediaType: "application/json" }],
                }),
            ),
        );
        events.finished();
    },
    cancelTask: async () => {
        throw new UnsupportedOperationError({
            message: "This read-only agent returns immediate messages, not persistent tasks.",
        });
    },
});

// Per-request state: no public client can retrieve another caller's stored tasks.
export const createSearchAgentTransport = (clientKey: string) =>
    new JsonRpcTransportHandler(
        new DefaultRequestHandler(buildSearchAgentCard(), new InMemoryTaskStore(), createExecutor(clientKey)),
    );
