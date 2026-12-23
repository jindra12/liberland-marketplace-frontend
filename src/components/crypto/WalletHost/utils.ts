import type { WalletChunk } from "./types";

export const retryFailedWalletChunks = (chunks: Array<Pick<WalletChunk<object>, "failed" | "retry">>) =>
    chunks.filter((chunk) => chunk.failed).forEach((chunk) => chunk.retry());
