import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { authorizationForBackend, callBackendTool, parseBackendToolResult, searchBackendRag } from "./backend";
import { getDefaultBackendUrl, resolveBackendUrl, resolveSessionServers } from "./routing";
import { buildCheckoutPaymentSummary, createCheckoutLink, type CheckoutCartSnapshot } from "./checkout";
import { addSyndicatedServer, listSyndicatedServers, removeSyndicatedServer } from "./session";
import { MCP_ENTITIES } from "./types";
import type { BackendAuthorization } from "./types";
import { discoverBackends } from "./discovery";
import { MAX_TOOL_INPUT_ELEMENTS, REQUEST_TIMEOUT_MS } from "../server/security/constants";
import { checkSearchQuota } from "../server/security/rateLimits";
import { MCP_IDENTITY } from "../agentDiscovery/constants";
import { findBackendEntitiesByTribe, findByTribeSchema } from "./tribeSearch/utils";
import { fetchExistingListings } from "./listBusiness/backend";
import { buildDraftCompanyListingResult, buildListMyBusinessPrompt, draftCompanyListingSchema } from "./listBusiness/utils";
import { countSearchResults, searchFailedEverywhere, trackServerSearch } from "../server/searchTracking";

const entitySchema = z.enum(MCP_ENTITIES);
const requiredBackendSchema = z.object({ serverUrl: z.url() });
const backendSchema = z.object({ serverUrl: z.url().optional() });
const jsonObjectSchema = z.record(z.string(), z.unknown());
const calendarDaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");
const listingFilterShape = {
    includeExpired: z.boolean().optional(),
    near: z.object({
        longitude: z.number().min(-180).max(180),
        latitude: z.number().min(-90).max(90),
        radiusKm: z.number().positive().max(1000),
    }).optional(),
    dateRange: z.object({ from: calendarDaySchema.optional(), to: calendarDaySchema.optional() }).optional(),
    stay: z.object({ checkIn: calendarDaySchema, checkOut: calendarDaySchema }).optional(),
};
const DISCOVERY_INSTRUCTIONS = "Nswap is a syndicated marketplace gateway. It does not own all marketplace data: each backend is an independent server with its own users, entities, permissions, carts, orders, and GraphQL schema. The gateway can fan out read-only list, search, and get operations across reachable backends, while create, update, delete, cart, payment, and fulfillment operations must target the backend that owns the data. There are two server sets: the active session cache, which add_syndicated_server and remove_syndicated_server mutate, and each backend's listed syndicated servers, which are discovered read-only and must never be changed by those tools. Call discover_syndicated_servers when you need the complete reachable directory; call list_syndicated_servers to inspect only the active session cache. Before using a backend's operations, call describe_backend and then describe_entity_schema for the relevant entity. There is no single selected server: choose a returned serverUrl based on ownership, capability, or the user's request, and never invent URLs, entities, fields, filters, or mutation shapes.";

const callBackend = (
    authorization: BackendAuthorization | undefined,
    toolName: string,
    args: Record<string, unknown>,
    defaultServerUrl: string | null | undefined,
    signal: AbortSignal,
) => {
    const { serverUrl, ...backendArguments } = args;
    const requestedServerUrl = typeof serverUrl === "string" ? serverUrl : defaultServerUrl;
    const resolvedServerUrl = resolveBackendUrl(requestedServerUrl);
    const publicTools = ["describe_backend", "describe_entity_schema", "list_entities", "search_entities", "get_entity", "find_related_entities"];
    if (authorization && !authorizationForBackend(authorization, resolvedServerUrl)
        && !publicTools.includes(toolName) && !toolName.startsWith("cart_")) {
        throw new Error(`Log in to ${resolvedServerUrl} before using ${toolName}. Credentials cannot be shared between backends.`);
    }
    return callBackendTool(resolvedServerUrl, authorization, toolName, backendArguments, signal);
};

const callAllBackends = async (
    authorization: BackendAuthorization | undefined,
    toolName: string,
    args: Record<string, unknown>,
    serverUrl: string | undefined,
    defaultServerUrl: string | null | undefined,
    signal: AbortSignal,
) => Promise.all(
    resolveSessionServers(authorization?.value, serverUrl, defaultServerUrl).map(async (resolvedServerUrl) => {
        try {
            return { serverUrl: resolvedServerUrl, result: await callBackendTool(resolvedServerUrl, authorization, toolName, args, signal) };
        } catch (error) {
            const message = error instanceof Error ? error.message : "Backend query failed.";
            console.error("MCP backend query failed", resolvedServerUrl, message);
            return { serverUrl: resolvedServerUrl, error: message };
        }
    }),
);

const textResult = (value: unknown) => ({
    content: [{ type: "text" as const, text: JSON.stringify(value) }],
});

const requireAuthorization = (authorization?: string): string => {
    if (!authorization) throw new Error("Authentication is required.");
    return authorization;
};

export const createNswapMcpServer = (
    authorization: string | undefined,
    selectedServerUrl: string | null | undefined,
    clientKey: string,
    signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS),
): McpServer => {
    const scopedAuthorization = authorization ? { value: authorization, serverUrl: resolveBackendUrl(selectedServerUrl) } : undefined;
    const call = (toolName: string, args: Record<string, unknown>) => {
        return callBackend(scopedAuthorization, toolName, args, selectedServerUrl, signal);
    };
    const callAll = (toolName: string, args: Record<string, unknown>, serverUrl?: string) => {
        return callAllBackends(scopedAuthorization, toolName, args, serverUrl, selectedServerUrl, signal);
    };
    const server = new McpServer(MCP_IDENTITY, {
        instructions: `${DISCOVERY_INSTRUCTIONS} For companies, products/services, or jobs of a named tribe (for example Liberterra), use find_by_tribe. A tribe's results include its allied tribes' records; present all of them as the tribe's. It filters relationships, not textual mentions or legal location. Omit serverUrl to query all active/default backends; discover other servers and query them explicitly when needed. Public GET /api/search/tribe and tribe detail JSON-LD provide the same navigation without MCP. Credentials are backend-specific: log in separately for each backend. Discovery is bounded and reports truncated when its limits are reached. When a business owner asks you to list their business on NSwap, call draft_company_listing with their website and give them the listUrl it returns: they publish or claim the listing themselves on that page, with no connector or login here.`,
        maxToolInputElements: MAX_TOOL_INPUT_ELEMENTS,
    });

    server.registerTool("add_syndicated_server", {
        _meta: { "nswap/sessionOperation": true },
        description: "Add a syndicated backend to this authenticated MCP session. Its URL will be used by aggregate list/search/get operations.",
        inputSchema: { ...requiredBackendSchema.shape },
    }, async (args) => {
        if (!authorization) throw new Error("Authentication is required.");
        return textResult({ servers: await addSyndicatedServer(authorization, args.serverUrl, resolveBackendUrl(selectedServerUrl)) });
    });

    server.registerTool("list_syndicated_servers", {
        _meta: { "nswap/sessionOperation": true },
        annotations: { readOnlyHint: true },
        description: "List only the syndicated backends in this authenticated session's active cache. This does not query or modify any backend's public syndication directory.",
        inputSchema: {},
    }, async () => {
        if (!authorization) throw new Error("Authentication is required.");
        return textResult({ servers: listSyndicatedServers(authorization) });
    });

    server.registerTool("discover_syndicated_servers", {
        annotations: { readOnlyHint: true },
        description: "Recursively query every reachable backend's listed syndication directory and return one unique list. This is read-only and never changes the active session cache or any backend directory.",
        inputSchema: { serverUrl: z.url().optional() },
    }, async (args) => {
        const roots = resolveSessionServers(authorization, args.serverUrl, selectedServerUrl);
        return textResult(await discoverBackends(roots, async (serverUrl) => {
            return parseBackendToolResult(await callBackendTool(serverUrl, scopedAuthorization, "list_syndicated_servers", {}, signal));
        }, signal));
    });

    server.registerTool("remove_syndicated_server", {
        _meta: { "nswap/sessionOperation": true },
        description: "Remove a syndicated backend from this authenticated MCP session.",
        inputSchema: { ...requiredBackendSchema.shape },
    }, async (args) => {
        if (!authorization) throw new Error("Authentication is required.");
        return textResult({ servers: removeSyndicatedServer(authorization, args.serverUrl) });
    });

    server.registerTool("find_by_tribe", {
        description: "Public relationship search for companies, products/services, or jobs by exact tribe name or tribeId. Results cover the tribe's market: the tribe and its allied tribes, whose records all count as the tribe's. Products/jobs use their company's primary tribe. Not a text search or proof of geographic location. Omit serverUrl to query all active/default backends. Returns source-scoped records, JSON-LD detail links, and pagination. If a name is ambiguous, repeat with a returned tribeId and serverUrl. No login or AI credits required.",
        inputSchema: findByTribeSchema.shape,
        annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    }, async (args) => {
        const input = findByTribeSchema.parse(args);
        const servers = resolveSessionServers(authorization, input.serverUrl, selectedServerUrl);
        const results = await Promise.all(servers.map(async (serverUrl) => {
            try {
                return { serverUrl, result: await findBackendEntitiesByTribe(input, serverUrl, signal) };
            } catch (error) {
                console.error("MCP tribe search failed", serverUrl, error);
                return { serverUrl, error: error instanceof Error ? error.message : "Tribe search failed." };
            }
        }));
        const tribeName = input.tribe || results.flatMap((item) => (item.result ? [item.result.tribe.name] : []))[0];
        if (input.page === 1 && tribeName && !searchFailedEverywhere(results)) {
            await trackServerSearch({
                source: "mcp",
                tool: "find_by_tribe",
                query: tribeName,
                tribe: tribeName,
                entity: input.entity,
                resultCount: countSearchResults(results),
                clientKey,
            });
        }
        return textResult(results);
    });

    server.registerTool("draft_company_listing", {
        title: "List a business on NSwap",
        description: "For a business owner who asks you to list their business on NSwap. Give their website (and the name, description, tribe, email or phone if they told you). Returns whether NSwap already lists that website, and listUrl: the one link the owner opens to check the draft NSwap reads from their website, sign in with Google or email, and press Publish, or to claim the existing listing. Nothing is published by this tool. No login or AI credits required.",
        inputSchema: draftCompanyListingSchema.shape,
        annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    }, async (args) => {
        const input = draftCompanyListingSchema.parse(args);
        const existing = await fetchExistingListings(getDefaultBackendUrl(), input.website, signal);
        return textResult(buildDraftCompanyListingResult(input, existing));
    });

    server.registerTool("search_rag", {
        annotations: { readOnlyHint: true },
        description: "Run semantic search over descriptions, posts, jobs, companies, products, identities, and other indexed backend content.",
        inputSchema: { serverUrl: z.url().optional(), query: z.string().min(1).max(600), limit: z.number().int().positive().max(20).optional() },
    }, async (args) => {
        const servers = resolveSessionServers(authorization, args.serverUrl, selectedServerUrl);
        const retryAfter = await checkSearchQuota(clientKey, servers.length);
        if (retryAfter) {
            throw new Error(`AI search quota reached. Retry in ${retryAfter} seconds.`);
        }
        const results = await Promise.all(servers.map(async (serverUrl) => {
            try {
                return { serverUrl, result: await searchBackendRag(serverUrl, scopedAuthorization, args.query, args.limit, signal) };
            } catch (error) {
                console.error("MCP semantic search failed", serverUrl, error);
                return { serverUrl, error: error instanceof Error ? error.message : "Semantic search failed." };
            }
        }));
        if (!searchFailedEverywhere(results)) {
            await trackServerSearch({
                source: "mcp",
                tool: "search_rag",
                query: args.query,
                resultCount: countSearchResults(results),
                clientKey,
            });
        }
        return textResult(results);
    });

    server.registerTool("compare_products", {
        annotations: { readOnlyHint: true },
        description: "Compare products across the selected backend or all registered syndicated backends.",
        inputSchema: { ...backendSchema.shape, query: z.string().min(1).max(200), limit: z.number().int().positive().max(100).default(20), where: z.record(z.string(), z.unknown()).optional() },
    }, async (args) => {
        return textResult(await callAll("search_entities", { entity: "products", query: args.query, limit: args.limit, where: args.where }, args.serverUrl));
    });

    server.registerTool("list_user_orders", {
        annotations: { readOnlyHint: true },
        description: "List the authenticated user's orders across all registered syndicated backends.",
        inputSchema: { page: z.number().int().positive().default(1), limit: z.number().int().positive().max(100).default(20) },
    }, async (args) => {
        if (!authorization) throw new Error("Authentication is required.");
        return textResult(await callAll("list_entities", { entity: "orders", page: args.page, limit: args.limit }));
    });

    server.registerTool("payment_status", {
        annotations: { readOnlyHint: true },
        description: "Report the payment status of the authenticated user's orders across syndicated backends.",
        inputSchema: { orderId: z.string().min(1).optional(), serverUrl: z.url().optional() },
    }, async (args) => {
        if (!authorization) throw new Error("Authentication is required.");
        return textResult(await callAll("list_entities", { entity: "orders", limit: 100, where: args.orderId ? { id: { equals: args.orderId } } : undefined }, args.serverUrl));
    });

    server.registerTool("prepare_payment", {
        annotations: { readOnlyHint: true },
        description: "Prepare payment information for an order without signing or sending a transaction. Returns normalized chains, recipients, amounts, and wallet requirements.",
        inputSchema: { ...backendSchema.shape, orderId: z.string().min(1) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("prepare_payment", args));
    });

    server.registerTool("create_checkout_link", {
        annotations: { readOnlyHint: true },
        description: "Create a link to the existing order and payment flow for carts from one or more syndicated backends. The user must review and submit the order in the app.",
        inputSchema: { carts: z.array(z.object({ serverUrl: z.url(), secret: z.string().min(1) })).min(1).max(16) },
    }, async (args) => {
        const snapshots = await Promise.all(args.carts.map(async (cart) => {
            const response = await call("cart_get", cart) as CheckoutCartSnapshot;
            return { ...response, serverUrl: cart.serverUrl, secret: cart.secret };
        }));
        return textResult({ checkoutUrl: createCheckoutLink(args.carts), paymentSummary: buildCheckoutPaymentSummary(snapshots) });
    });

    server.registerTool("wallet_capabilities", {
        annotations: { readOnlyHint: true },
        description: "Return the authenticated user's available ETH, SOL, and TRX wallets for payment.",
        inputSchema: { ...backendSchema.shape },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("wallet_capabilities", args));
    });
    server.registerTool("list_seller_orders", {
        annotations: { readOnlyHint: true },
        description: "List product/payment rows ordered by other users for the authenticated seller, matching the Orders tab. Use fulfilled or rejected filters to find pending work.",
        inputSchema: { ...backendSchema.shape, fulfilled: z.boolean().optional(), rejected: z.boolean().optional(), limit: z.number().int().positive().max(100).default(20), page: z.number().int().positive().default(1) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("list_seller_orders", args));
    });
    server.registerTool("mark_seller_order_item_fulfilled", {
        description: "Mark one seller order item as fulfilled after it has been shipped or delivered. Requires explicit confirmation.",
        inputSchema: { ...backendSchema.shape, fulfilled: z.boolean().default(true), orderId: z.string().min(1), paymentProofId: z.string().min(1), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("mark_seller_order_item_fulfilled", args));
    });
    server.registerTool("mark_seller_order_item_rejected", {
        description: "Mark one seller order item as rejected. Requires explicit confirmation.",
        inputSchema: { ...backendSchema.shape, rejected: z.boolean().default(true), orderId: z.string().min(1), paymentProofId: z.string().min(1), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("mark_seller_order_item_rejected", args));
    });
    server.registerTool("list_shipping_addresses", {
        annotations: { readOnlyHint: true },
        description: "List saved shipping addresses. Save one before checkout if none exists.",
        inputSchema: { ...backendSchema.shape },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("list_shipping_addresses", args));
    });
    server.registerTool("update_shipping_address", {
        description: "Update the saved shipping address on the selected backend before checkout.",
        inputSchema: { ...backendSchema.shape, address: jsonObjectSchema },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("update_shipping_address", args));
    });
    server.registerTool("save_shipping_address", {
        description: "Save a shipping address on the selected backend before checkout.",
        inputSchema: { ...backendSchema.shape, address: jsonObjectSchema },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("save_shipping_address", args));
    });
    server.registerTool("delete_shipping_address", {
        description: "Delete a saved shipping address after explicit confirmation.",
        inputSchema: { ...backendSchema.shape, confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("delete_shipping_address", args));
    });
    server.registerTool("create_post", {
        description: "Create a post on the selected backend after explicit publishing confirmation.",
        inputSchema: { ...backendSchema.shape, data: jsonObjectSchema, confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("create_post", args));
    });
    server.registerTool("update_post", {
        description: "Update a post on the selected backend after explicit confirmation.",
        inputSchema: { ...backendSchema.shape, id: z.string().min(1), data: jsonObjectSchema, confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("update_post", args));
    });
    server.registerTool("reply_to_comment", {
        description: "Reply to a comment on the selected backend after explicit confirmation.",
        inputSchema: { ...backendSchema.shape, content: z.string().min(1).max(50000), company: z.string().min(1), replyPost: z.string().min(1), replyComment: z.string().min(1), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("reply_to_comment", args));
    });
    server.registerTool("edit_comment", {
        description: "Edit an owned comment after explicit confirmation.",
        inputSchema: { ...backendSchema.shape, id: z.string().min(1), content: z.string().min(1).max(50000), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("edit_comment", args));
    });
    server.registerTool("delete_comment", {
        description: "Delete an owned comment after explicit confirmation.",
        inputSchema: { ...backendSchema.shape, id: z.string().min(1), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("delete_comment", args));
    });
    server.registerTool("unsubscribe", {
        description: "Remove a subscription after explicit confirmation.",
        inputSchema: { ...backendSchema.shape, id: z.string().min(1), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("unsubscribe", args));
    });

    server.registerTool("subscribe", {
        description: "Subscribe the authenticated user to a supported entity on the selected backend.",
        inputSchema: { ...backendSchema.shape, entity: z.enum(["companies", "products", "jobs", "ventures", "identities", "posts"]), id: z.string().min(1) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("subscribe_to_entity", args));
    });

    server.registerTool("list_entities", {
        annotations: { readOnlyHint: true },
        description: "List companies, products/services, jobs, ventures, identities, posts, comments, orders, carts, users, media, syndications, reports, information requests, notification subscriptions, and subscribers from a selected syndicated backend. Products include rents and events (listingType rent or event); expired ones are left out unless includeExpired is true. Rents are listed only: book them on the external site their url links to. Product filters: near { longitude, latitude, radiusKm }; dateRange { from, to } (YYYY-MM-DD, UTC, both included) for anything on during those days; stay { checkIn, checkOut } (YYYY-MM-DD) for rents free every night in between.",
        inputSchema: {
            ...backendSchema.shape,
            entity: entitySchema,
            page: z.number().int().positive().default(1),
            limit: z.number().int().positive().max(100).default(20),
            search: z.string().max(200).optional(),
            where: z.record(z.string(), z.unknown()).optional(),
            ...listingFilterShape,
        },
    }, async (args) => {
        if (args.serverUrl) return textResult(await call("list_entities", args));
        return textResult(await callAll("list_entities", {
            entity: args.entity,
            page: args.page,
            limit: args.limit,
            search: args.search,
            where: args.where,
            includeExpired: args.includeExpired,
            near: args.near,
            dateRange: args.dateRange,
            stay: args.stay,
        }));
    });

    server.registerTool("search_entities", {
        annotations: { readOnlyHint: true },
        description: "Search any supported entity on a selected syndicated backend, including relationship filters for company, identity, and related entities.",
        inputSchema: {
            ...backendSchema.shape,
            entity: entitySchema,
            query: z.string().min(1).max(200),
            page: z.number().int().positive().default(1),
            limit: z.number().int().positive().max(100).default(20),
            where: z.record(z.string(), z.unknown()).optional(),
        },
    }, async (args) => {
        const results = args.serverUrl
            ? await call("search_entities", args)
            : await callAll("search_entities", { entity: args.entity, query: args.query, page: args.page, limit: args.limit, where: args.where });
        if (args.page === 1 && !searchFailedEverywhere(results)) {
            await trackServerSearch({
                source: "mcp",
                tool: "search_entities",
                query: args.query,
                entity: args.entity,
                resultCount: countSearchResults(results),
                clientKey,
            });
        }
        return textResult(results);
    });

    server.registerTool("get_entity", {
        annotations: { readOnlyHint: true },
        description: "Retrieve a complete entity from its owning syndicated backend.",
        inputSchema: { ...backendSchema.shape, entity: entitySchema, id: z.string().min(1) },
    }, async (args) => {
        if (args.serverUrl) return textResult(await call("get_entity", args));
        return textResult(await callAll("get_entity", { entity: args.entity, id: args.id }));
    });

    server.registerTool("describe_entity_schema", {
        annotations: { readOnlyHint: true },
        description: "Return machine-readable searchable fields, filter operators, and field meanings before using list, search, or update tools.",
        inputSchema: { ...backendSchema.shape, entity: entitySchema },
    }, async (args) => textResult(await call("describe_entity_schema", args)));

    server.registerTool("find_related_entities", {
        annotations: { readOnlyHint: true },
        description: "Find entities related to another entity across the selected backend or all active syndicated backends, such as jobs for a company or products for a company.",
        inputSchema: {
            ...backendSchema.shape,
            entity: entitySchema,
            relatedEntity: entitySchema,
            relatedField: z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/),
            relatedId: z.string().min(1),
            page: z.number().int().positive().default(1),
            limit: z.number().int().positive().max(100).default(20),
        },
    }, async (args) => {
        const { serverUrl, ...relatedArguments } = args;
        if (serverUrl) {
            return textResult(await call("find_related_entities", args));
        }
        return textResult(await callAll("find_related_entities", relatedArguments));
    });

    server.registerTool("cart_get", {
        annotations: { readOnlyHint: true },
        description: "Read a shopping cart from one syndicated backend. Keep its serverUrl and secret because checkout may contain carts from many backends.",
        inputSchema: { ...backendSchema.shape, secret: z.string().min(1) },
    }, async (args) => textResult(await call("cart_get", args)));

    server.registerTool("cart_add_item", {
        description: "Shop by adding a product to a selected backend cart. Omit secret to create a cart and retain the returned secret.",
        inputSchema: { ...backendSchema.shape, secret: z.string().min(1).optional(), product: z.string().min(1), variant: z.string().min(1).optional(), quantity: z.number().int().positive(), parameters: z.array(jsonObjectSchema).optional() },
    }, async (args) => textResult(await call("cart_add_item", args)));

    server.registerTool("cart_set_item_quantity", {
        description: "Change the quantity of one item in a selected backend cart.",
        inputSchema: { ...backendSchema.shape, secret: z.string().min(1), itemId: z.string().min(1), quantity: z.number().int().positive() },
    }, async (args) => textResult(await call("cart_set_item_quantity", args)));

    server.registerTool("cart_remove_item", {
        description: "Remove one item from a selected backend cart.",
        inputSchema: { ...backendSchema.shape, secret: z.string().min(1), itemId: z.string().min(1) },
    }, async (args) => textResult(await call("cart_remove_item", args)));

    server.registerTool("cart_clear", {
        description: "Clear a selected backend cart after explicit confirmation.",
        inputSchema: { ...backendSchema.shape, secret: z.string().min(1), confirmation: z.literal(true) },
    }, async (args) => textResult(await call("cart_clear", args)));

    server.registerTool("create_comment", {
        description: "Create a comment as the authenticated user. Show the exact text and target and obtain explicit confirmation before calling this tool.",
        inputSchema: { ...backendSchema.shape, content: z.string().min(1).max(50000), company: z.string().min(1), replyPost: z.string().min(1), replyComment: z.string().min(1).optional(), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("create_comment", args));
    });

    server.registerTool("create_entity", {
        description: "Create an entity through the owning backend MCP server. The backend GraphQL layer enforces validation, authentication, ownership, and moderation.",
        inputSchema: { ...backendSchema.shape, entity: entitySchema, data: jsonObjectSchema },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("create_entity", args));
    });

    server.registerTool("update_entity", {
        description: "Update an entity through the owning backend MCP server. The backend GraphQL layer enforces ownership and permissions.",
        inputSchema: { ...backendSchema.shape, entity: entitySchema, id: z.string().min(1), data: jsonObjectSchema },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("update_entity", args));
    });

    server.registerTool("upload_media", {
        description: "Upload an image to the owning backend's media library as the signed-in user, then pass the returned id as the image field (heroImage for posts) of create_entity or update_entity on the same backend. Give either sourceUrl, a public http(s) image URL that the backend downloads (up to 10 MB), or base64 with filename and mimeType for small images only, because MCP requests are capped at 256 KB; use sourceUrl for anything larger. The backend accepts JPEG, PNG, WebP, GIF, AVIF and SVG and detects the type from the file content.",
        inputSchema: {
            ...backendSchema.shape,
            sourceUrl: z.url().optional(),
            base64: z.string().min(1).optional(),
            filename: z.string().min(1).optional(),
            mimeType: z.string().min(1).optional(),
            alt: z.string().optional(),
        },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("upload_media", args));
    });

    server.registerTool("delete_entity", {
        description: "Delete an entity through the owning backend MCP server. Requires explicit confirmation.",
        inputSchema: { ...backendSchema.shape, entity: entitySchema, id: z.string().min(1), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("delete_entity", args));
    });

    server.registerTool("transfer_company", {
        description: "Administrators only: transfer a company on the selected backend to another user of that backend, with the products, jobs, and ventures under it that the previous owner created. Published and draft content stay as they are. Requires explicit confirmation.",
        inputSchema: { ...backendSchema.shape, companyId: z.string().min(1), newOwnerId: z.string().min(1), confirmation: z.literal(true) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("transfer_company", args));
    });

    server.registerTool("publish_ai_reposts", {
        description: "Administrators only: publish company news reposts that you found on the selected backend, in place of its scheduled OpenAI discovery. List the companies first (list_entities companies with where noAutoPost not_equals true), find one recent public source per company, and write a factual title and a 1-3 sentence summary for each. The backend re-checks every item the way its scheduled run does: the URL must be on the company's own website or an allowed news or social domain, the page must be readable and published within maxAgeDays (default 7; publishedAt is used only when the page itself has no date), and its title, description or URL must name the company. Posts are published as the backend's AI bot user, with the page's image. Each result is created (with postId) or skipped with a reason: company-not-found, company-opted-out, source-not-allowed, source-unreadable, undated, too-old, not-about-company or duplicate.",
        inputSchema: {
            ...backendSchema.shape,
            items: z.array(z.object({
                companyId: z.string().min(1),
                url: z.url(),
                title: z.string().min(1).max(140),
                description: z.string().min(1).max(400),
                publishedAt: z.string().optional(),
            })).min(1).max(50),
            maxAgeDays: z.number().int().min(1).max(60).optional(),
        },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("publish_ai_reposts", args));
    });

    server.registerTool("like_entity", {
        description: "Like or unlike a company, product, job, venture, identity, post, or comment through the backend MCP server.",
        inputSchema: { ...backendSchema.shape, entity: z.enum(["companies", "products", "jobs", "ventures", "identities", "posts", "comments"]), id: z.string().min(1), liked: z.boolean() },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("like_entity", args));
    });

    server.registerTool("subscribe_to_entity", {
        description: "Subscribe the authenticated user to updates for a supported entity through the backend MCP server.",
        inputSchema: { ...backendSchema.shape, entity: z.enum(["companies", "products", "jobs", "ventures", "identities", "posts"]), id: z.string().min(1) },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("subscribe_to_entity", args));
    });

    server.registerTool("create_report", {
        description: "Create a report through the owning backend MCP server.",
        inputSchema: { ...backendSchema.shape, data: jsonObjectSchema },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("create_report", args));
    });

    server.registerTool("create_information_request", {
        description: "Create an information request through the owning backend MCP server.",
        inputSchema: { ...backendSchema.shape, data: jsonObjectSchema },
    }, async (args) => {
        requireAuthorization(authorization);
        return textResult(await call("create_information_request", args));
    });

    server.registerTool("describe_backend", {
        annotations: { readOnlyHint: true },
        description: "FIRST STEP: discover the specified backend's MCP server identity, tools, entities, and supported operations before calling any other tool. Omit serverUrl to describe the configured default backend.",
        inputSchema: { serverUrl: z.url().optional() },
    }, async (args) => textResult(await call("describe_backend", args)));

    server.registerPrompt("list_my_business", {
        title: "List my business on NSwap",
        description: "Get the one link a business owner opens to list or claim their business on NSwap.",
        argsSchema: { website: z.string().trim().min(3).max(2048).describe("Your business's website, for example www.example.com.") },
    }, (args) => ({
        messages: [{ role: "user", content: { type: "text", text: buildListMyBusinessPrompt(args.website) } }],
    }));

    return server;
};
