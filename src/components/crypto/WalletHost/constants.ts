/** A failed download of wallet code is tried this many times in all before the wallet UI offers a manual retry. */
export const WALLET_CHUNK_LOAD_ATTEMPTS = 4;
/** Wait before the first retry; it doubles for each later one (0.5 s, 1 s, 2 s). */
export const WALLET_CHUNK_RETRY_BASE_MS = 500;
