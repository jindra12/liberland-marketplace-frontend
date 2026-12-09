import type { ActiveTribe } from "../components/tribeContext/types";
import { isSameServer, isSameTribe, isTribeItem } from "../components/tribeContext/utils";
import { SITE_URL } from "../siteUrl";

import { MARKET_SEARCH_PARAM, MARKET_SEARCH_TERM_PLACEHOLDER } from "./constants";
import type { MarketSearchCategoryKey, MarketSearchDoc, MarketSearchSplit } from "./types";

/** A result's tribes: its own, its company's, and any secondary tribes it is listed under. */
const getIdentityIds = (doc: MarketSearchDoc): string[] =>
    [doc.identity?.id, doc.company?.identity?.id, ...(doc.allowedIdentities ?? []).map((identity) => identity.id)].filter(
        (id): id is string => Boolean(id),
    );

export const isInTribe = (category: MarketSearchCategoryKey, doc: MarketSearchDoc, tribe: ActiveTribe): boolean =>
    category === "tribes"
        ? isSameTribe(tribe, { id: doc.id, serverURL: doc.serverURL ?? "" })
        : isTribeItem(tribe, doc.serverURL || doc.company?.serverURL, getIdentityIds(doc));

/** The search index can hold several entries for one record; each record is listed once. */
const uniqueRecords = <TDoc extends MarketSearchDoc>(docs: TDoc[]) =>
    docs.filter(
        (doc, index) =>
            docs.findIndex((other) => other.id === doc.id && isSameServer(other.serverURL, doc.serverURL)) === index,
    );

/** Without a tribe every result is in scope. Each part keeps the backends' ranking. */
export const splitByTribe = <TDoc extends MarketSearchDoc>(
    category: MarketSearchCategoryKey,
    docs: TDoc[],
    tribe: ActiveTribe | undefined,
): MarketSearchSplit<TDoc> => {
    const records = uniqueRecords(docs);
    return tribe
        ? {
              own: records.filter((doc) => isInTribe(category, doc, tribe)),
              others: records.filter((doc) => !isInTribe(category, doc, tribe)),
          }
        : { own: records, others: [] };
};

/** Spaces around the words would only narrow the backends' "contains" match. */
export const normalizeMarketSearchTerm = (value: string) => value.trim();

/** `/?q=…` or `/tribes/liberland/home?q=…`: the page a search is shown on. */
export const buildMarketSearchPath = (basePath: string, term: string) => {
    const params = new URLSearchParams({ [MARKET_SEARCH_PARAM]: term });
    return `${basePath}?${params.toString()}`;
};

/** schema.org SearchAction for a page that takes `?q=`; readers fill in the search_term_string placeholder. */
export const buildMarketSearchAction = (basePath: string, name: string, description: string) => ({
    "@type": "SearchAction",
    name,
    description,
    target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}${basePath}?${MARKET_SEARCH_PARAM}={${MARKET_SEARCH_TERM_PLACEHOLDER}}`,
        httpMethod: "GET",
        encodingType: "text/html",
    },
    "query-input": `required name=${MARKET_SEARCH_TERM_PLACEHOLDER}`,
});

/** Site-wide search actions: the results page, and the same search as plain JSON. */
export const marketSearchActions = () => [
    buildMarketSearchAction(
        "/",
        "Search every category",
        "Searches products and services, companies, jobs, ventures, posts and tribes by name or title. The results are in the page HTML, JSON-LD and markdown.",
    ),
    {
        "@type": "SearchAction",
        name: "Search every category as JSON",
        description:
            "The same search as plain JSON. Add tribe=<slug or exact name> to list that tribe's results first and other tribes' results separately.",
        target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/api/search?${MARKET_SEARCH_PARAM}={${MARKET_SEARCH_TERM_PLACEHOLDER}}&format=json`,
            httpMethod: "GET",
            encodingType: "application/json",
        },
        "query-input": `required name=${MARKET_SEARCH_TERM_PLACEHOLDER}`,
    },
];
