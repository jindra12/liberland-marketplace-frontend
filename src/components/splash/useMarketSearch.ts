import * as React from "react";

import { useSearchParams } from "react-router-dom";

import {
    useSearchCompaniesQuery,
    useSearchIdentitiesQuery,
    useSearchJobsQuery,
    useSearchPostsQuery,
    useSearchProductsQuery,
    useSearchStartupsQuery,
} from "../hooks";
import {
    mapSearchCompanies,
    mapSearchIdentities,
    mapSearchJobs,
    mapSearchPosts,
    mapSearchProducts,
    mapSearchStartups,
} from "../search/utils";
import type { ActiveTribe } from "../tribeContext/types";
import { isSameTribe, isTribeItem } from "../tribeContext/utils";

import { MARKET_SEARCH_LIMIT, MARKET_SEARCH_PARAM } from "./constants";
import type { MarketAccordionModel, MarketSectionData } from "./types";

export type MarketSearchModel = Omit<MarketAccordionModel, "hasSyndication" | "showBrowseAll">;

type TribeLinked = { serverURL?: string | null };

/** The homepage search lives in the URL, so a result's back button lands on the same results. */
export const useMarketSearchTerm = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const term = searchParams.get(MARKET_SEARCH_PARAM) ?? "";
    const setTerm = React.useCallback(
        (value: string) =>
            setSearchParams((current) => {
                const next = new URLSearchParams(current);
                if (value) {
                    next.set(MARKET_SEARCH_PARAM, value);
                } else {
                    next.delete(MARKET_SEARCH_PARAM);
                }
                return next;
            }),
        [setSearchParams],
    );

    return { term, setTerm };
};

/** Stable: the tribe's own results move to the front, each group keeps the backends' ranking. */
const tribeFirst = <TDoc extends TribeLinked>(
    docs: TDoc[],
    tribe: ActiveTribe | undefined,
    isOwn: (tribe: ActiveTribe, doc: TDoc) => boolean,
): TDoc[] => (tribe ? [...docs.filter((doc) => isOwn(tribe, doc)), ...docs.filter((doc) => !isOwn(tribe, doc))] : docs);

const hasOwnIdentity = (tribe: ActiveTribe, doc: TribeLinked & { identity?: { id: string } | null }) =>
    isTribeItem(tribe, doc.serverURL, doc.identity ? [doc.identity.id] : []);

const hasCompanyIdentity = (
    tribe: ActiveTribe,
    doc: TribeLinked & { company?: { identity?: { id: string } | null } | null },
) => isTribeItem(tribe, doc.serverURL, doc.company?.identity ? [doc.company.identity.id] : []);

const isTribeItself = (tribe: ActiveTribe, doc: TribeLinked & { id: string }) =>
    isSameTribe(tribe, { id: doc.id, serverURL: doc.serverURL ?? "" });

const toSection = <TDoc>(
    items: TDoc[],
    query: { isLoading: boolean; error?: Error | null; refetch: () => unknown },
): MarketSectionData<TDoc> => ({
    items,
    isLoading: query.isLoading,
    error: query.error,
    refetch: () => void query.refetch(),
});

/**
 * Runs every category's existing search across the enabled backends at once;
 * inside a tribe, that tribe's results lead each category.
 */
export const useMarketSearch = (term: string, tribe: ActiveTribe | undefined): MarketSearchModel => {
    const variables = { searchTerm: term, page: 1, limit: MARKET_SEARCH_LIMIT };
    const options = { enabled: term.length > 0 };
    const products = useSearchProductsQuery(variables, options);
    const companies = useSearchCompaniesQuery(variables, options);
    const jobs = useSearchJobsQuery(variables, options);
    const ventures = useSearchStartupsQuery(variables, options);
    const tribes = useSearchIdentitiesQuery(variables, options);
    const posts = useSearchPostsQuery(variables, options);

    return {
        products: toSection(
            tribeFirst(mapSearchProducts(products.data?.Searches?.docs), tribe, hasCompanyIdentity),
            products,
        ),
        companies: toSection(
            tribeFirst(mapSearchCompanies(companies.data?.Searches?.docs), tribe, hasOwnIdentity),
            companies,
        ),
        jobs: toSection(tribeFirst(mapSearchJobs(jobs.data?.Searches?.docs), tribe, hasCompanyIdentity), jobs),
        ventures: toSection(
            tribeFirst(mapSearchStartups(ventures.data?.Searches?.docs), tribe, hasOwnIdentity),
            ventures,
        ),
        tribes: toSection(tribeFirst(mapSearchIdentities(tribes.data?.Searches?.docs), tribe, isTribeItself), tribes),
        posts: {
            ...toSection(tribeFirst(mapSearchPosts(posts.data?.Searches?.docs), tribe, hasCompanyIdentity), posts),
            hasMore: false,
            loadMore: () => undefined,
            refetch: () => void posts.refetch(),
        },
    };
};
