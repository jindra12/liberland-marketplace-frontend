import {
    TribeCompaniesDocument,
    TribeJobsDocument,
    TribeNetworkDocument,
    TribePostsDocument,
    TribeProductsDocument,
    TribeStartupsDocument,
    useTribeCompaniesQuery as useTribeCompaniesQuerySingle,
    useTribeJobsQuery as useTribeJobsQuerySingle,
    useTribeNetworkQuery as useTribeNetworkQuerySingle,
    useTribePostsQuery as useTribePostsQuerySingle,
    useTribeProductsQuery as useTribeProductsQuerySingle,
    useTribeStartupsQuery as useTribeStartupsQuerySingle,
} from "../../generated/graphql";
import { useAccumulatedDocs } from "../../hooks/useAccumulatedDocs";
import { useListPage } from "../../hooks/useListPage";
import { enhancedQueryFactory } from "../hooks";
import type { MarketAccordionModel } from "../splash/types";

import { TRIBE_HOME_POSTS_LIMIT, TRIBE_HOME_SECTION_LIMIT } from "./constants";
import type { TribeNetworkTribe } from "./types";
import { getRankedDocs, getTribeDistances } from "./utils";

const useTribeNetworkQuery = enhancedQueryFactory(useTribeNetworkQuerySingle, TribeNetworkDocument, false);
const useTribeCompaniesQuery = enhancedQueryFactory(useTribeCompaniesQuerySingle, TribeCompaniesDocument, false);
const useTribeJobsQuery = enhancedQueryFactory(useTribeJobsQuerySingle, TribeJobsDocument, false);
const useTribePostsQuery = enhancedQueryFactory(useTribePostsQuerySingle, TribePostsDocument, false);
const useTribeProductsQuery = enhancedQueryFactory(useTribeProductsQuerySingle, TribeProductsDocument, false);
const useTribeStartupsQuery = enhancedQueryFactory(useTribeStartupsQuerySingle, TribeStartupsDocument, false);

type TribeHome = {
    tribe: TribeNetworkTribe | undefined;
    isLoading: boolean;
    model: MarketAccordionModel;
};

/**
 * Tribe IDs and the content linked to them are local to the tribe's own backend,
 * so every query goes there; the feeds wait for the network to know which tribes to rank.
 */
export const useTribeHome = (tribeId: string, serverUrl: string): TribeHome => {
    const network = useTribeNetworkQuery({ tribeId, url: serverUrl });
    const entries = network.data?.TribeNetwork || [];
    const tribes = getTribeDistances(tribeId, entries);
    const feedOptions = { enabled: network.isSuccess };
    const sectionVariables = { tribes, page: 1, limit: TRIBE_HOME_SECTION_LIMIT, url: serverUrl };
    const { page, setPage } = useListPage(`tribe-homepage-posts-${tribeId}`, serverUrl);
    const products = useTribeProductsQuery(sectionVariables, feedOptions);
    const companies = useTribeCompaniesQuery(sectionVariables, feedOptions);
    const jobs = useTribeJobsQuery(sectionVariables, feedOptions);
    const ventures = useTribeStartupsQuery(sectionVariables, feedOptions);
    const posts = useTribePostsQuery({ tribes, page, limit: TRIBE_HOME_POSTS_LIMIT, url: serverUrl }, feedOptions);
    // Rank each page on its own and append it, so loading more never reshuffles posts already on screen.
    const postItems = useAccumulatedDocs(getRankedDocs(posts.data?.TribePosts?.docs), page);

    return {
        tribe: entries.find((entry) => entry.distance === 0)?.tribe,
        isLoading: network.isLoading,
        model: {
            products: {
                items: getRankedDocs(products.data?.TribeProducts?.docs),
                isLoading: network.isLoading || products.isLoading,
            },
            companies: {
                items: getRankedDocs(companies.data?.TribeCompanies?.docs),
                isLoading: network.isLoading || companies.isLoading,
            },
            jobs: {
                items: getRankedDocs(jobs.data?.TribeJobs?.docs),
                isLoading: network.isLoading || jobs.isLoading,
            },
            ventures: {
                items: getRankedDocs(ventures.data?.TribeStartups?.docs),
                isLoading: network.isLoading || ventures.isLoading,
            },
            tribes: {
                items: entries.filter((entry) => entry.distance > 0).map((entry) => entry.tribe),
                isLoading: network.isLoading,
            },
            posts: {
                items: postItems,
                isLoading: network.isLoading || posts.isLoading,
                hasMore: Boolean(posts.data?.TribePosts?.hasNextPage),
                loadMore: () => setPage(page + 1),
                refetch: posts.refetch,
            },
            hasSyndication: false,
        },
    };
};
