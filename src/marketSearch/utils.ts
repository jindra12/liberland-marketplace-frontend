import type { ActiveTribe } from "../components/tribeContext/types";
import { trimTrailingSlashes } from "../backendUrl";
import { isSameTribe } from "../components/tribeContext/utils";
import { SITE_URL } from "../siteUrl";

import { MARKET_MAX_ALLIES, MARKET_SEARCH_PARAM, MARKET_SEARCH_TERM_PLACEHOLDER } from "./constants";
import type { MarketSearchCategoryKey, MarketSearchDoc, MarketSearchSplit, TribeMarket } from "./types";

/** A result's tribes: its own, its company's, and any secondary tribes it is listed under. */
const getIdentityIds = (doc: MarketSearchDoc): string[] =>
    [doc.identity?.id, doc.company?.identity?.id, ...(doc.allowedIdentities ?? []).map((identity) => identity.id)].filter(
        (id): id is string => Boolean(id),
    );

/** Records and tribes are the same when both their backend and their ID match. */
const getRecordKey = (id: string, serverURL?: string | null) => `${trimTrailingSlashes(serverURL || "")}\n${id}`;

type RankedTribe = { rank: number; tribe: ActiveTribe };

/** Each market's tribes by backend and ID, kept for as long as the market is in use. */
const rankedTribes = new WeakMap<TribeMarket, Map<string, RankedTribe>>();

const getRankedTribes = (market: TribeMarket) => {
    const known = rankedTribes.get(market);
    if (known) {
        return known;
    }
    // Listed last to first, so a tribe named twice keeps its first place.
    const tribes = new Map(
        [market.tribe, ...market.allies]
            .map((tribe, rank): [string, RankedTribe] => [getRecordKey(tribe.id, tribe.serverURL), { rank, tribe }])
            .reverse(),
    );
    rankedTribes.set(market, tribes);
    return tribes;
};

/** The market's tribe a result belongs to: the tribe itself first, else the first ally it names. */
export const findMarketTribe = (
    category: MarketSearchCategoryKey,
    doc: MarketSearchDoc,
    market: TribeMarket,
): ActiveTribe | undefined => {
    const serverURL = category === "tribes" ? doc.serverURL : doc.serverURL || doc.company?.serverURL;
    if (!serverURL) {
        return undefined;
    }
    const tribes = getRankedTribes(market);
    return (category === "tribes" ? [doc.id] : getIdentityIds(doc))
        .flatMap((id) => tribes.get(getRecordKey(id, serverURL)) ?? [])
        .reduce<RankedTribe | undefined>((first, next) => (first && first.rank < next.rank ? first : next), undefined)
        ?.tribe;
};

/** A tribe and the allies listed in its network; a tribe without a network is a market of one. */
export const buildTribeMarket = (
    tribe: ActiveTribe,
    network: Array<{ distance: number; tribe: { id: string; name: string; serverURL?: string | null; slug?: string | null } }>,
): TribeMarket => ({
    tribe,
    allies: network
        .filter((entry) => entry.distance > 0 && !isSameTribe(tribe, { id: entry.tribe.id, serverURL: tribe.serverURL }))
        .slice(0, MARKET_MAX_ALLIES)
        .map((entry) => ({
            id: entry.tribe.id,
            name: entry.tribe.name,
            serverURL: entry.tribe.serverURL || tribe.serverURL,
            slug: entry.tribe.slug,
        })),
});

/** The IDs of every tribe in the market, for queries that filter by a list of tribes. */
export const getMarketIds = (market: TribeMarket) => [market.tribe.id, ...market.allies.map((ally) => ally.id)];

/** The tribe at distance 0 and its allies at 1, for the ranked tribe feeds. */
export const getMarketDistances = (market: TribeMarket) => [
    { id: market.tribe.id, distance: 0 },
    ...market.allies.map((ally) => ({ id: ally.id, distance: 1 })),
];

/** "Liberland", "Liberland and Prospera", "Liberland, Prospera and Zuzalu". */
export const listTribeNames = (tribes: Array<Pick<ActiveTribe, "name">>) =>
    tribes.length > 1
        ? `${tribes
              .slice(0, -1)
              .map((tribe) => tribe.name)
              .join(", ")} and ${tribes[tribes.length - 1].name}`
        : tribes.map((tribe) => tribe.name).join("");

/** The search index can hold several entries for one record; each record is listed once. */
const uniqueRecords = <TDoc extends MarketSearchDoc>(docs: TDoc[]) => {
    const seen = new Set<string>();
    return docs.filter((doc) => {
        const key = getRecordKey(doc.id, doc.serverURL);
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
};

/** Without a tribe every result is in scope; within one, its allies' results are its own. Each part keeps the backends' ranking. */
export const splitByMarket = <TDoc extends MarketSearchDoc>(
    category: MarketSearchCategoryKey,
    docs: TDoc[],
    market: TribeMarket | undefined,
): MarketSearchSplit<TDoc> => {
    const records = uniqueRecords(docs);
    if (!market) {
        return { own: records, others: [] };
    }
    const scoped = records.map((doc) => ({ doc, isOwn: Boolean(findMarketTribe(category, doc, market)) }));
    return {
        own: scoped.filter((record) => record.isOwn).map((record) => record.doc),
        others: scoped.filter((record) => !record.isOwn).map((record) => record.doc),
    };
};

/** Spaces around the words would only narrow the backends' "contains" match. */
export const normalizeMarketSearchTerm = (value: string) => value.trim();

/** `/?q=…` or `/tribes/liberland?q=…`: the page a search is shown on. */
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
            "The same search as plain JSON. Add tribe=<slug or exact name> to list that tribe's market (the tribe and its allied tribes) first and other tribes' results separately.",
        target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/api/search?${MARKET_SEARCH_PARAM}={${MARKET_SEARCH_TERM_PLACEHOLDER}}&format=json`,
            httpMethod: "GET",
            encodingType: "application/json",
        },
        "query-input": `required name=${MARKET_SEARCH_TERM_PLACEHOLDER}`,
    },
];
