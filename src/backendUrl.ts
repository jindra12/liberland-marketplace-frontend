export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "https://backend.nswap.io";

/** Reads each character once, however long the address is. */
export const trimTrailingSlashes = (value: string): string => {
    let end = value.length;
    while (value[end - 1] === "/") {
        end -= 1;
    }
    return value.slice(0, end);
};

/** Readable tribe URLs (/tribes/:slug) resolve on the default backend, so only its tribes may use them. */
export const isDefaultBackendUrl = (value?: string | null): boolean =>
    Boolean(value) && trimTrailingSlashes(value!) === trimTrailingSlashes(BACKEND_URL);
