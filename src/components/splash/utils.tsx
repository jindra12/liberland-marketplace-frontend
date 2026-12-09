import * as React from "react";

import { CompanyCard } from "../cards/CompanyCard";
import { IdentityCard } from "../cards/IdentityCard";
import { JobCard } from "../cards/JobCard";
import { ProductServiceCard } from "../cards/ProductServiceCard";
import { StartupCard } from "../cards/StartupCard";
import { PostListInternal } from "../lists/PostListInternal";
import type { PostDoc } from "../shared/post/types";

import type { MarketSearchSection } from "./types";
import type { MarketSearchModel } from "./useMarketSearch";

/** Stable sort: posts with equal hot scores keep the order the backends returned them in. */
export const getHotPosts = (posts: PostDoc[]) =>
    [...posts].sort((left, right) => (right.hotScore ?? right.likeCount ?? 0) - (left.hotScore ?? left.likeCount ?? 0));

export const isMarketAccordionSectionEnabled = (
    query: {
        isLoading: boolean;
        error?: Error | null;
    },
    count: number,
    minimumCount = 1,
): boolean => query.isLoading || Boolean(query.error) || count >= minimumCount;

/** Every category of one search model, in display order. */
export const getMarketSearchSections = (results: MarketSearchModel): MarketSearchSection[] => [
    {
        key: "products",
        title: "Products / Services",
        count: results.products.items.length,
        isLoading: results.products.isLoading,
        error: results.products.error,
        refetch: results.products.refetch,
        body: <ProductServiceCard items={results.products.items} loading={results.products.isLoading} />,
    },
    {
        key: "companies",
        title: "Companies",
        count: results.companies.items.length,
        isLoading: results.companies.isLoading,
        error: results.companies.error,
        refetch: results.companies.refetch,
        body: <CompanyCard items={results.companies.items} loading={results.companies.isLoading} />,
    },
    {
        key: "jobs",
        title: "Jobs",
        count: results.jobs.items.length,
        isLoading: results.jobs.isLoading,
        error: results.jobs.error,
        refetch: results.jobs.refetch,
        body: <JobCard items={results.jobs.items} loading={results.jobs.isLoading} />,
    },
    {
        key: "ventures",
        title: "Ventures",
        count: results.ventures.items.length,
        isLoading: results.ventures.isLoading,
        error: results.ventures.error,
        refetch: results.ventures.refetch,
        body: <StartupCard items={results.ventures.items} loading={results.ventures.isLoading} />,
    },
    {
        key: "posts",
        title: "Posts",
        count: results.posts.items.length,
        isLoading: results.posts.isLoading,
        error: results.posts.error,
        refetch: results.posts.refetch,
        body: (
            <PostListInternal
                items={results.posts.items}
                hasMore={false}
                loading={results.posts.isLoading}
                next={results.posts.loadMore}
                refetch={results.posts.refetch}
                titleHidden
            />
        ),
    },
    {
        key: "tribes",
        title: "Tribes",
        count: results.tribes.items.length,
        isLoading: results.tribes.isLoading,
        error: results.tribes.error,
        refetch: results.tribes.refetch,
        body: <IdentityCard items={results.tribes.items} loading={results.tribes.isLoading} />,
    },
];
