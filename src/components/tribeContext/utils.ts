import { isDefaultBackendUrl } from "../../backendUrl";
import { decodeServerUrlSegment, encodeServerUrlSegment } from "../../routes";

import { TRIBE_PARAM, TRIBE_SCOPED_ROUTES, TRIBE_SERVER_PARAM } from "./constants";
import type { ActiveTribe, TribeParam } from "./types";

const trimTrailingSlashes = (value?: string | null) => (value || "").replace(/\/+$/, "");

export const isSameServer = (left?: string | null, right?: string | null) =>
    Boolean(left) && trimTrailingSlashes(left) === trimTrailingSlashes(right);

export const isSameTribe = (left?: Pick<ActiveTribe, "id" | "serverURL">, right?: Pick<ActiveTribe, "id" | "serverURL">) =>
    Boolean(left && right) && left!.id === right!.id && isSameServer(left!.serverURL, right!.serverURL);

/** `?tribe=liberland` for slugged tribes on the default backend, `?tribe=<id>&tribeServer=<hex>` otherwise. */
export const getTribeSearch = (tribe: ActiveTribe): string => {
    const params = new URLSearchParams();
    if (tribe.slug && isDefaultBackendUrl(tribe.serverURL)) {
        params.set(TRIBE_PARAM, tribe.slug);
    } else {
        params.set(TRIBE_PARAM, tribe.id);
        params.set(TRIBE_SERVER_PARAM, encodeServerUrlSegment(tribe.serverURL));
    }
    return `?${params.toString()}`;
};

/** Top-level collection links stay within the active tribe; every other link is left alone. */
export const withTribeScope = (route: string, tribe: ActiveTribe | undefined): string =>
    tribe && TRIBE_SCOPED_ROUTES.includes(route) ? `${route}${getTribeSearch(tribe)}` : route;

export const readTribeParam = (searchParams: URLSearchParams): TribeParam | undefined => {
    const value = searchParams.get(TRIBE_PARAM);
    if (!value) {
        return undefined;
    }
    const serverURL = decodeServerUrlSegment(searchParams.get(TRIBE_SERVER_PARAM) ?? "");
    return serverURL ? { value, serverURL } : { value };
};

export const matchesTribeParam = (tribe: ActiveTribe, param: TribeParam): boolean =>
    param.serverURL
        ? tribe.id === param.value && isSameServer(tribe.serverURL, param.serverURL)
        : (tribe.slug === param.value || tribe.id === param.value) && isDefaultBackendUrl(tribe.serverURL);

/** Items count as the tribe's own when they come from its backend and name it among their tribes. */
export const isTribeItem = (tribe: ActiveTribe, serverURL: string | null | undefined, identityIds: string[]) =>
    isSameServer(serverURL, tribe.serverURL) && identityIds.includes(tribe.id);

export const parseStoredTribe = (value: string | null): ActiveTribe | undefined => {
    if (!value) {
        return undefined;
    }
    try {
        const parsed = JSON.parse(value) as Partial<ActiveTribe>;
        return parsed && typeof parsed.id === "string" && typeof parsed.serverURL === "string" && typeof parsed.name === "string"
            ? { id: parsed.id, serverURL: parsed.serverURL, name: parsed.name, slug: parsed.slug ?? null }
            : undefined;
    } catch {
        return undefined;
    }
};
