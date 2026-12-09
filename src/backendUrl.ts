export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "https://backend.nswap.io";

const trimTrailingSlashes = (value: string) => value.replace(/\/+$/, "");

/** Readable tribe URLs (/tribes/:slug) resolve on the default backend, so only its tribes may use them. */
export const isDefaultBackendUrl = (value?: string | null): boolean =>
    Boolean(value) && trimTrailingSlashes(value!) === trimTrailingSlashes(BACKEND_URL);
