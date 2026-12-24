import type { ParsedUrlQuery } from "node:querystring";
import type { GetServerSideProps } from "next";
import Negotiator from "negotiator";
import { buildJsonLdAlternateUrl, serializeJsonLd } from "../../jsonLd/utils";
import { JSON_LD_MEDIA_TYPE } from "../../jsonLd/constants";
import { SITE_URL } from "../../siteUrl";
import { SEO_BY_ROUTE } from "../../shellPage/seo";
import type { CollectionPageProps } from "../types";
import type { JsonLdPageMetadata, JsonLdResponse } from "./types";
import { buildPageMarkdown, wantsMarkdown } from "../markdown/utils";
import { AGENT_DISCOVERY_LINKS } from "../../agentDiscovery/constants";
import { fetchHomepageMetadata } from "../homepage/utils";
import { trackPageSearch } from "../searchTracking";
import { readMarketSearchQuery } from "../marketSearch/utils";
import { acquirePageSlot } from "../security/limits";
import { checkPageLimit, getClientRateLimitKey } from "../security/rateLimits";

export const jsonLdPageResponse = <T extends JsonLdPageMetadata>(
    metadata: T,
    query: Record<string, string | string[] | undefined>,
    response: JsonLdResponse,
    accept?: string,
) => {
    const jsonLdAlternateUrl = buildJsonLdAlternateUrl(metadata.canonicalPath);
    const current = response.getHeader("Link");
    const existing = Array.isArray(current) ? current.join(", ") : typeof current === "string" ? current : "";
    const discoveryLinks = AGENT_DISCOVERY_LINKS.map(
        (link) => `<${new URL(link.href, SITE_URL).href}>; rel="${link.rel}"; type="${link.type}"`,
    );
    response.setHeader(
        "Link",
        [existing, ...discoveryLinks, `<${jsonLdAlternateUrl}>; rel="alternate"; type="${JSON_LD_MEDIA_TYPE}"`]
            .filter(Boolean)
            .join(", "),
    );
    const vary = response.getHeader("Vary");
    response.setHeader("Vary", [Array.isArray(vary) ? vary.join(", ") : vary, "Accept"].filter(Boolean).join(", "));
    if (query.format === "markdown" || (!query.format && wantsMarkdown(accept))) {
        response.setHeader("Content-Type", "text/markdown; charset=utf-8");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Cache-Control", "private, no-store");
        response.end(buildPageMarkdown(metadata));
        return { props: { ...metadata, jsonLdAlternateUrl, readableOnly: false } };
    }
    if (
        query.format === "jsonld" ||
        (!query.format &&
            new Negotiator({ headers: { accept } }).mediaType(["text/html", JSON_LD_MEDIA_TYPE]) === JSON_LD_MEDIA_TYPE)
    ) {
        response.setHeader("Content-Type", `${JSON_LD_MEDIA_TYPE}; charset=utf-8`);
        response.setHeader("Content-Location", jsonLdAlternateUrl);
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Content-Security-Policy", "default-src 'none'");
        response.setHeader(
            "Cache-Control",
            (response.statusCode || 200) >= 400 ? "no-store" : "public, max-age=60, stale-if-error=300",
        );
        response.setHeader(
            "Link",
            [response.getHeader("Link"), `<${new URL(metadata.canonicalPath, SITE_URL).href}>; rel="canonical"`]
                .filter(Boolean)
                .join(", "),
        );
        response.end(serializeJsonLd({ "@context": "https://schema.org", "@graph": metadata.jsonLd }));
    }
    // Next requires JSON-safe props, including optional fields inside structured data.
    const props: T & { jsonLdAlternateUrl: string; readableOnly: boolean } = JSON.parse(
        serializeJsonLd({ ...metadata, jsonLdAlternateUrl, readableOnly: query.format === "html" }),
    );
    return { props };
};

const BUSY_PAGE_TITLE = "Marketplace page temporarily unavailable";

/**
 * Keeps a page that reads a backend for every view within its client's page limits. A refused page says when to
 * retry, in the HTML, JSON-LD and markdown, and still opens the app for people.
 */
export const withPageLimits =
    <TProps extends object, TParams extends ParsedUrlQuery>(
        getProps: GetServerSideProps<TProps, TParams>,
    ): GetServerSideProps<TProps | CollectionPageProps, TParams> =>
    async (context) => {
        const clientKey = getClientRateLimitKey(context.req);
        const wait = await checkPageLimit(clientKey);
        const release = wait ? null : await acquirePageSlot(clientKey);
        if (release) {
            try {
                return await getProps(context);
            } finally {
                release();
            }
        }
        const retryAfter = wait || 5;
        context.res.statusCode = wait ? 429 : 503;
        context.res.setHeader("Cache-Control", "no-store");
        context.res.setHeader("Retry-After", String(retryAfter));
        const description = `Too many pages were requested at once. Retry in ${retryAfter} seconds; nothing is wrong with the page itself.`;
        const metadata: CollectionPageProps = {
            title: BUSY_PAGE_TITLE,
            description,
            canonicalPath: context.resolvedUrl.split("?")[0],
            jsonLd: [],
            extraMetaTags: [],
            extraLinks: [],
            content: { title: BUSY_PAGE_TITLE, description, items: [], links: [] },
        };
        return jsonLdPageResponse(metadata, context.query, context.res, context.req.headers.accept);
    };

const getHomepageProps: GetServerSideProps<CollectionPageProps> = async (context) =>
    jsonLdPageResponse(
        await fetchHomepageMetadata(readMarketSearchQuery(context.query), undefined, (result) =>
            trackPageSearch(context.req, result),
        ),
        context.query,
        context.res,
        context.req.headers.accept,
    );

const getHomepageSearchProps = withPageLimits(getHomepageProps);

export const createPublicShellPageProps = (route: "/" | "/syndication"): GetServerSideProps<CollectionPageProps> => {
    return async (context) => {
        if (route === "/") {
            return readMarketSearchQuery(context.query) ? getHomepageSearchProps(context) : getHomepageProps(context);
        }
        const seo = SEO_BY_ROUTE[route];
        return jsonLdPageResponse(
            {
                title: seo.title,
                description: seo.description,
                canonicalPath: route,
                jsonLd: seo.buildJsonLd?.(route) || [],
                extraMetaTags: seo.keywords?.length ? [{ name: "keywords", content: seo.keywords.join(", ") }] : [],
                extraLinks: [],
            },
            context.query,
            context.res,
            context.req.headers.accept,
        );
    };
};
