import { useAccumulatedDocs } from "../../hooks/useAccumulatedDocs";
import { useListPage } from "../../hooks/useListPage";
import { useEndpointContext } from "../EndpointContext";
import {
    useHotPostsQuery,
    useListCompaniesQuery,
    useListIdentitiesQuery,
    useListJobsQuery,
    useListProductsQuery,
    useListStartupsQuery,
} from "../hooks";
import { activeListingWhere, currentMinute } from "../listings/utils";

import { MARKET_ACCORDION_POSTS_QUERY_LIMIT, MARKET_ACCORDION_POSTS_SORT } from "./constants";
import type { MarketAccordionModel } from "./types";
import { getHotPosts } from "./utils";

export const useMarketAccordion = (): MarketAccordionModel => {
    const { page, setPage } = useListPage("homepage-popular-posts");
    const companies = useListCompaniesQuery({ page: 1, limit: 7 });
    const jobs = useListJobsQuery({ page: 1, limit: 7 });
    const products = useListProductsQuery({ page: 1, limit: 7, where: activeListingWhere(currentMinute()) });
    const ventures = useListStartupsQuery({ page: 1, limit: 7 });
    const tribes = useListIdentitiesQuery({ page: 1, limit: 7 });
    const posts = useHotPostsQuery({
        page,
        limit: MARKET_ACCORDION_POSTS_QUERY_LIMIT,
        sort: MARKET_ACCORDION_POSTS_SORT,
    });
    // Rank each page on its own and append it, so loading more never reshuffles posts already on screen.
    const postItems = useAccumulatedDocs(getHotPosts(posts.data?.Posts?.docs || []), page);
    const { urls } = useEndpointContext();

    return {
        products: { items: products.data?.Products?.docs || [], isLoading: products.isLoading },
        companies: { items: companies.data?.Companies?.docs || [], isLoading: companies.isLoading },
        jobs: { items: jobs.data?.Jobs?.docs || [], isLoading: jobs.isLoading },
        ventures: { items: ventures.data?.Startups?.docs || [], isLoading: ventures.isLoading },
        tribes: { items: tribes.data?.Identities?.docs || [], isLoading: tribes.isLoading },
        posts: {
            items: postItems,
            isLoading: posts.isLoading,
            hasMore: Boolean(posts.data?.Posts?.hasNextPage),
            loadMore: () => setPage(page + 1),
            refetch: posts.refetch,
        },
        hasSyndication: urls.length > 1,
    };
};
