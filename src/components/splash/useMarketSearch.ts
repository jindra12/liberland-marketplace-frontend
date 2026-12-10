import * as React from "react";

import { useSearchParams } from "react-router-dom";

import { MARKET_SEARCH_LIMIT, MARKET_SEARCH_PARAM } from "../../marketSearch/constants";
import type { MarketSearchSplit } from "../../marketSearch/types";
import { splitByMarket } from "../../marketSearch/utils";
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
import { useTribeMarket } from "../tribeContext/useTribeMarket";

import type { MarketAccordionModel, MarketSectionData } from "./types";

export type MarketSearchModel = Omit<MarketAccordionModel, "hasSyndication" | "showBrowseAll">;

/** Inside a tribe, `own` holds its market's matches (its allies' included) and `others` every other tribe's. */
export type MarketSearchGroups = {
    own: MarketSearchModel;
    others: MarketSearchModel | undefined;
    /** The tribes whose listings count as the tribe's own. */
    allies: ActiveTribe[];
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
    isMarketLoading: boolean,
): MarketSectionData<TDoc> => ({
    items,
    isLoading: query.isLoading || isMarketLoading,
    error: query.error,
    refetch: () => {
        query.refetch();
    },
});

/** Runs every category's search across the enabled backends at once; inside a tribe, splits off its market's results. */
export const useMarketSearch = (term: string, tribe: ActiveTribe | undefined): MarketSearchGroups => {
    const variables = { searchTerm: term, page: 1, limit: MARKET_SEARCH_LIMIT };
    const options = { enabled: term.length > 0 };
    // Allies are listed on the tribe's own backend; until they load, results wait rather than jump between groups.
    const { market, isLoading: isMarketLoading } = useTribeMarket(tribe, term.length > 0);
    const products = useSearchProductsQuery(variables, options);
    const companies = useSearchCompaniesQuery(variables, options);
    const jobs = useSearchJobsQuery(variables, options);
    const ventures = useSearchStartupsQuery(variables, options);
    const tribes = useSearchIdentitiesQuery(variables, options);
    const posts = useSearchPostsQuery(variables, options);

    const split = {
        products: splitByMarket("products", mapSearchProducts(products.data?.Searches?.docs), market),
        companies: splitByMarket("companies", mapSearchCompanies(companies.data?.Searches?.docs), market),
        jobs: splitByMarket("jobs", mapSearchJobs(jobs.data?.Searches?.docs), market),
        ventures: splitByMarket("ventures", mapSearchStartups(ventures.data?.Searches?.docs), market),
        tribes: splitByMarket("tribes", mapSearchIdentities(tribes.data?.Searches?.docs), market),
        posts: splitByMarket("posts", mapSearchPosts(posts.data?.Searches?.docs), market),
    };
    const buildModel = (part: SearchPart): MarketSearchModel => ({
        products: toSection(split.products[part], products, isMarketLoading),
        companies: toSection(split.companies[part], companies, isMarketLoading),
        jobs: toSection(split.jobs[part], jobs, isMarketLoading),
        ventures: toSection(split.ventures[part], ventures, isMarketLoading),
        tribes: toSection(split.tribes[part], tribes, isMarketLoading),
        posts: {
            ...toSection(split.posts[part], posts, isMarketLoading),
            hasMore: false,
            loadMore: () => undefined,
            refetch: () => {
                posts.refetch();
            },
        },
    });

    return {
        own: buildModel("own"),
        others: tribe ? buildModel("others") : undefined,
        allies: market?.allies ?? [],
    };
};
