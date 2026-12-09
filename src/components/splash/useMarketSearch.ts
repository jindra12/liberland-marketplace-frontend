import * as React from "react";

import { useSearchParams } from "react-router-dom";

import { MARKET_SEARCH_LIMIT, MARKET_SEARCH_PARAM } from "../../marketSearch/constants";
import type { MarketSearchSplit } from "../../marketSearch/types";
import { splitByTribe } from "../../marketSearch/utils";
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

import type { MarketAccordionModel, MarketSectionData } from "./types";

export type MarketSearchModel = Omit<MarketAccordionModel, "hasSyndication" | "showBrowseAll">;

/** Inside a tribe, `others` holds every other tribe's matches, shown after the tribe's own. */
export type MarketSearchGroups = {
    own: MarketSearchModel;
    others: MarketSearchModel | undefined;
};

type SearchPart = keyof MarketSearchSplit<unknown>;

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

const toSection = <TDoc>(
    items: TDoc[],
    query: { isLoading: boolean; error?: Error | null; refetch: () => unknown },
): MarketSectionData<TDoc> => ({
    items,
    isLoading: query.isLoading,
    error: query.error,
    refetch: () => {
        query.refetch();
    },
});

/** Runs every category's search across the enabled backends at once; inside a tribe, splits off its own results. */
export const useMarketSearch = (term: string, tribe: ActiveTribe | undefined): MarketSearchGroups => {
    const variables = { searchTerm: term, page: 1, limit: MARKET_SEARCH_LIMIT };
    const options = { enabled: term.length > 0 };
    const products = useSearchProductsQuery(variables, options);
    const companies = useSearchCompaniesQuery(variables, options);
    const jobs = useSearchJobsQuery(variables, options);
    const ventures = useSearchStartupsQuery(variables, options);
    const tribes = useSearchIdentitiesQuery(variables, options);
    const posts = useSearchPostsQuery(variables, options);

    const split = {
        products: splitByTribe("products", mapSearchProducts(products.data?.Searches?.docs), tribe),
        companies: splitByTribe("companies", mapSearchCompanies(companies.data?.Searches?.docs), tribe),
        jobs: splitByTribe("jobs", mapSearchJobs(jobs.data?.Searches?.docs), tribe),
        ventures: splitByTribe("ventures", mapSearchStartups(ventures.data?.Searches?.docs), tribe),
        tribes: splitByTribe("tribes", mapSearchIdentities(tribes.data?.Searches?.docs), tribe),
        posts: splitByTribe("posts", mapSearchPosts(posts.data?.Searches?.docs), tribe),
    };
    const buildModel = (part: SearchPart): MarketSearchModel => ({
        products: toSection(split.products[part], products),
        companies: toSection(split.companies[part], companies),
        jobs: toSection(split.jobs[part], jobs),
        ventures: toSection(split.ventures[part], ventures),
        tribes: toSection(split.tribes[part], tribes),
        posts: {
            ...toSection(split.posts[part], posts),
            hasMore: false,
            loadMore: () => undefined,
            refetch: () => {
                posts.refetch();
            },
        },
    });

    return { own: buildModel("own"), others: tribe ? buildModel("others") : undefined };
};
