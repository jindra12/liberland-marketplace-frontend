import type React from "react";
import type { ReactNode } from "react";

import type { CompanyCard } from "../cards/CompanyCard";
import type { IdentityCard } from "../cards/IdentityCard";
import type { JobCard } from "../cards/JobCard";
import type { ProductServiceCard } from "../cards/ProductServiceCard";
import type { StartupCard } from "../cards/StartupCard";
import type { PostDoc } from "../shared/post/types";

export interface MarketSection {
    key: string;
    title: string;
    route: string;
    body: ReactNode;
    error?: Error | null;
    refetch?: () => void;
}

export interface MarketSectionData<TItem> {
    items: TItem[];
    isLoading: boolean;
    error?: Error | null;
    refetch?: () => void;
}

export interface MarketPostsData extends MarketSectionData<PostDoc> {
    hasMore: boolean;
    loadMore: () => void;
    refetch: () => void;
}

/** What the homepage accordion renders, whichever feed (whole marketplace or one tribe) supplies it. */
export interface MarketAccordionModel {
    products: MarketSectionData<React.ComponentProps<typeof ProductServiceCard>["items"][number]>;
    companies: MarketSectionData<React.ComponentProps<typeof CompanyCard>["items"][number]>;
    jobs: MarketSectionData<React.ComponentProps<typeof JobCard>["items"][number]>;
    ventures: MarketSectionData<React.ComponentProps<typeof StartupCard>["items"][number]>;
    tribes: MarketSectionData<React.ComponentProps<typeof IdentityCard>["items"][number]>;
    posts: MarketPostsData;
    hasSyndication: boolean;
    /** Adds a "Browse all" button beside each section heading. */
    showBrowseAll?: boolean;
}

/** One category in the search results: its cards, or its error. */
export type MarketSearchSection = {
    key: string;
    title: string;
    count: number;
    isLoading: boolean;
    error?: Error | null;
    refetch?: () => void;
    body: React.ReactNode;
};
