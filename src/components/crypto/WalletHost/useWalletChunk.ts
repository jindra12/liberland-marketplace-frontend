import * as React from "react";

import { loadWithRetry } from "../../../agentDiscovery/utils";

import { WALLET_CHUNK_LOAD_ATTEMPTS, WALLET_CHUNK_RETRY_BASE_MS } from "./constants";
import type { WalletChunk } from "./types";

interface WalletChunkResult<T> {
    attempt: number;
    value?: T;
    failed?: boolean;
}

/**
 * Downloads a code-split wallet module, retrying failed downloads so a network blip does not leave a payment or wallet
 * screen without its code. `load` must be a stable, module-level function. Nothing is downloaded until `start` is true
 * or `request` is called.
 */
export const useWalletChunk = <T>(load: () => Promise<T>, start: boolean): WalletChunk<T> => {
    // 0 means not requested yet; every manual retry starts a new attempt.
    const [attempt, setAttempt] = React.useState(start ? 1 : 0);
    const [result, setResult] = React.useState<WalletChunkResult<T>>({ attempt: 0 });

    React.useEffect(() => {
        if (attempt === 0) {
            return;
        }
        const controller = new AbortController();
        loadWithRetry(load, controller.signal, WALLET_CHUNK_LOAD_ATTEMPTS, WALLET_CHUNK_RETRY_BASE_MS).then(
            (value) => !controller.signal.aborted && setResult({ attempt, value }),
            () => !controller.signal.aborted && setResult({ attempt, failed: true }),
        );
        return () => controller.abort();
    }, [attempt, load]);

    const request = React.useCallback(() => setAttempt((current) => current || 1), []);
    const retry = React.useCallback(() => setAttempt((current) => current + 1), []);
    const current = result.attempt === attempt ? result : undefined;

    return { value: current?.value, failed: Boolean(current?.failed), request, retry };
};
