import React, { useEffect } from "react";
import type {} from "webmcp-types";
import { Modal } from "antd";
import { WEBMCP_LOAD_ATTEMPTS, WEBMCP_LOAD_RETRY_BASE_MS } from "./constants";
import { loadWithRetry } from "./utils";

/**
 * Loads the tool code, retrying a failed download, so a network blip does not leave an agent's browser without the
 * site's tools.
 */
const loadWebMcpModules = (signal: AbortSignal) =>
    loadWithRetry(
        async () => {
            const [{ registerMarketplaceTools }, { confirmWebMcpTool }] = await Promise.all([
                import("./webmcp/utils"),
                import("./webmcp/confirmation/utils"),
            ]);
            return { registerMarketplaceTools, confirmWebMcpTool };
        },
        signal,
        WEBMCP_LOAD_ATTEMPTS,
        WEBMCP_LOAD_RETRY_BASE_MS,
    );

export const WebMcpRegistration: React.FunctionComponent = () => {
    const [modal, contextHolder] = Modal.useModal();
    useEffect(() => {
        if (!document.modelContext) {
            return;
        }
        const controller = new AbortController();
        const context = document.modelContext;
        const register = async () => {
            try {
                // The MCP client SDK is only needed by browsers that expose WebMCP, so it stays out of every page's bundle.
                const { registerMarketplaceTools, confirmWebMcpTool } = await loadWebMcpModules(controller.signal);
                controller.signal.throwIfAborted();
                await registerMarketplaceTools(context, controller.signal, (tool, input, signal) => confirmWebMcpTool(modal, tool, input, signal));
            } catch (error) {
                if (!controller.signal.aborted) {
                    console.error("WebMCP tool registration failed", error);
                    controller.abort(error);
                }
            }
        };
        register();
        return () => controller.abort();
    }, [modal]);
    return <>{contextHolder}</>;
};
