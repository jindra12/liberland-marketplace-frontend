/** Waits for `ms`, or rejects as soon as `signal` aborts. */
export const waitUnlessAborted = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        signal.throwIfAborted();
        const onAbort = () => {
            clearTimeout(timer);
            reject(signal.reason);
        };
        const timer = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, ms);
        signal.addEventListener("abort", onAbort, { once: true });
    });

/**
 * Runs `load` until it succeeds, up to `attempts` times, waiting `baseMs` before the first retry and twice as long
 * before each later one. Webpack requests a chunk again after a failed download, so this rides out a network blip.
 */
export const loadWithRetry = async <T>(load: () => Promise<T>, signal: AbortSignal, attempts: number, baseMs: number): Promise<T> => {
    for (let attempt = 1; ; attempt++) {
        try {
            return await load();
        } catch (error) {
            if (attempt >= attempts) {
                throw error;
            }
            await waitUnlessAborted(baseMs * 2 ** (attempt - 1), signal);
        }
    }
};
