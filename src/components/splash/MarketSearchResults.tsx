import * as React from "react";

import { Alert, Button, Empty, Flex, Grid, Typography } from "antd";

import { CompanyCard } from "../cards/CompanyCard";
import { IdentityCard } from "../cards/IdentityCard";
import { JobCard } from "../cards/JobCard";
import { ProductServiceCard } from "../cards/ProductServiceCard";
import { StartupCard } from "../cards/StartupCard";
import { PostListInternal } from "../lists/PostListInternal";
import { useTribeContext } from "../tribeContext/TribeContext";

import { useMarketSearch, useMarketSearchTerm } from "./useMarketSearch";

type MarketSearchSection = {
    key: string;
    title: string;
    count: number;
    isLoading: boolean;
    error?: Error | null;
    refetch?: () => void;
    body: React.ReactNode;
};

export const MarketSearchResults: React.FunctionComponent = () => {
    const { md } = Grid.useBreakpoint();
    const { term, setTerm } = useMarketSearchTerm();
    const { activeTribe } = useTribeContext();
    const results = useMarketSearch(term, activeTribe);
    const sections: MarketSearchSection[] = [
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
    const visibleSections = sections.filter((section) => section.isLoading || section.error || section.count > 0);

    return (
        <Flex vertical gap={md ? 32 : 24} className="MarketSearch__results" data-section="search">
            <Flex gap={12} align="center" justify="space-between" wrap>
                <Typography.Title level={2} className="MarketAccordion__title">
                    Results for “{term}”
                </Typography.Title>
                <Button onClick={() => setTerm("")}>Clear search</Button>
            </Flex>
            {visibleSections.length === 0 && <Empty description={`Nothing matches “${term}”.`} />}
            {visibleSections.map((section) => (
                <section key={section.key} className="MarketSearch__section" data-section={`search-${section.key}`}>
                    <Typography.Title level={3} className="MarketSearch__sectionTitle">
                        {section.title}
                    </Typography.Title>
                    {section.error ? (
                        <Alert
                            showIcon
                            type="error"
                            message={`Could not search ${section.title.toLowerCase()}.`}
                            action={<Button onClick={section.refetch}>Retry</Button>}
                        />
                    ) : (
                        section.body
                    )}
                </section>
            ))}
        </Flex>
    );
};
