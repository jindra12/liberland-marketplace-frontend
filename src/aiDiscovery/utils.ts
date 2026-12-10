import { SITE_URL } from "../siteUrl";
import { z } from "zod";
import { MARKET_SEARCH_PARAM } from "../marketSearch/constants";
import { TRIBE_HOME_PATHNAME } from "./constants";

export const isWebsiteUrl = (value: string): boolean => z.httpUrl().safeParse(value).success;

export const readablePageUrl = (href: string, readableOnly?: boolean): string => {
    if (!readableOnly) {
        return href;
    }
    const url = new URL(href, SITE_URL);
    if (url.origin !== SITE_URL) {
        return href;
    }
    url.searchParams.set("format", "html");
    return url.href;
};

/** The page a reader should search from: a tribe homepage searches its own tribe's market, any other page the whole marketplace. */
export const getDiscoverySearchPath = (pathname: string, asPath: string): string =>
    pathname === TRIBE_HOME_PATHNAME ? asPath.split(/[?#]/)[0] : "/";

export const buildDiscoveryPageUrl = (searchPath: string): string => `${SITE_URL}${searchPath}`;

export const buildDiscoverySearchUrl = (searchPath: string, term: string): string =>
    `${buildDiscoveryPageUrl(searchPath)}?${new URLSearchParams({ [MARKET_SEARCH_PARAM]: term }).toString()}`;
