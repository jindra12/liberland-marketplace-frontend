import * as React from "react";

import { Link } from "react-router-dom";

import { ArrowRightOutlined } from "@ant-design/icons";
import { Alert, Button, Flex, Grid, Typography } from "antd";

import { routes } from "../../routes";
import { CompanyCard } from "../cards/CompanyCard";
import { IdentityCard } from "../cards/IdentityCard";
import { JobCard } from "../cards/JobCard";
import { ProductServiceCard } from "../cards/ProductServiceCard";
import { StartupCard } from "../cards/StartupCard";
import { PostListInternal } from "../lists/PostListInternal";
import { SlicePostList } from "../lists/SlicePostList";
import { RouteButton } from "../RouteButton";
import { AnimatedIn } from "../shared/AnimatedIn/AnimatedIn";
import { useTribeContext } from "../tribeContext/TribeContext";
import { withTribeScope } from "../tribeContext/utils";

import { MARKET_ACCORDION_POST_SLICES } from "./constants";
import { SyndicationSection } from "./SyndicationSection";
import type { MarketAccordionModel, MarketSection } from "./types";
import { isMarketAccordionSectionEnabled } from "./utils";

type MarketAccordionProps = {
    model: MarketAccordionModel;
};

export const MarketAccordion: React.FunctionComponent<MarketAccordionProps> = (props) => {
    const { md } = Grid.useBreakpoint();
    const { activeTribe } = useTribeContext();
    const model = props.model;
    const sections = [
        {
            key: "products",
            error: model.products.error,
            refetch: model.products.refetch,
            title: "Products",
            route: routes.productsServices.route,
            body: <ProductServiceCard items={model.products.items} loading={model.products.isLoading} />,
            enabled: isMarketAccordionSectionEnabled(model.products, model.products.items.length),
        },
        {
            key: "companies",
            error: model.companies.error,
            refetch: model.companies.refetch,
            title: "Companies",
            route: routes.companies.route,
            body: <CompanyCard items={model.companies.items} loading={model.companies.isLoading} />,
            enabled: isMarketAccordionSectionEnabled(model.companies, model.companies.items.length),
        },
        {
            key: "jobs",
            error: model.jobs.error,
            refetch: model.jobs.refetch,
            title: "Jobs",
            route: routes.jobs.route,
            body: <JobCard items={model.jobs.items} loading={model.jobs.isLoading} />,
            enabled: isMarketAccordionSectionEnabled(model.jobs, model.jobs.items.length),
        },
        {
            key: "ventures",
            error: model.ventures.error,
            refetch: model.ventures.refetch,
            title: "Ventures",
            route: routes.ventures.route,
            body: <StartupCard items={model.ventures.items} loading={model.ventures.isLoading} />,
            enabled: isMarketAccordionSectionEnabled(model.ventures, model.ventures.items.length),
        },
        {
            key: "tribes",
            title: "Tribes",
            route: routes.tribes.route,
            body: <IdentityCard items={model.tribes.items} loading={model.tribes.isLoading} />,
            enabled: isMarketAccordionSectionEnabled(model.tribes, model.tribes.items.length),
        },
        {
            key: "syndication",
            title: "Syndication",
            route: routes.syndication.route,
            body: <SyndicationSection />,
            enabled: model.hasSyndication,
        },
    ].filter((section) => section.enabled);

    const postGroups = MARKET_ACCORDION_POST_SLICES.slice(0, Math.max(0, sections.length - 1));
    const restOffset = postGroups.reduce((offset, group) => offset + group.limit, 0);
    const items = sections.flatMap<MarketSection>((section, index) => {
        const group = postGroups[index];
        if (!group || (!model.posts.isLoading && model.posts.items.length <= group.offset)) {
            return [section];
        }

        return [
            section,
            {
                key: `posts-${group.key}`,
                title: "Popular posts",
                route: routes.posts.route,
                body: (
                    <SlicePostList
                        items={model.posts.items}
                        offset={group.offset}
                        limit={group.limit}
                        loading={model.posts.isLoading}
                        className={group.className}
                    />
                ),
            },
        ];
    });
    const visibleItems = [
        ...items,
        ...(model.posts.items.length > restOffset || model.posts.isLoading || model.posts.hasMore || model.posts.error
            ? [
                  {
                      key: "posts-rest",
                      error: model.posts.error,
                      refetch: model.posts.refetch,
                      title: "Popular posts",
                      route: routes.posts.route,
                      body: (
                          <PostListInternal
                              items={model.posts.items.slice(restOffset)}
                              hasMore={model.posts.hasMore}
                              loading={model.posts.isLoading}
                              next={model.posts.loadMore}
                              refetch={model.posts.refetch}
                              titleHidden
                          />
                      ),
                  },
              ]
            : []),
    ];
    const firstPostKey = visibleItems.find((item) => item.key.startsWith("posts-"))?.key;

    return (
        <Flex vertical gap={md ? 32 : 24} className={md ? "MarketAccordion" : "MarketAccordionMobile"}>
            {visibleItems.map((item) => (
                <AnimatedIn key={item.key}>
                    <section
                        className={md ? "MarketAccordion__section" : "MarketAccordionMobile__section"}
                        data-section={item.key}
                    >
                        <Flex
                            gap={12}
                            align="center"
                            justify="space-between"
                            wrap
                            className={md ? "MarketAccordion__header" : "MarketAccordionMobile__header"}
                        >
                            {/* Later post groups keep a screen-reader heading but no invisible, focusable link. */}
                            {item.key.startsWith("posts-") && item.key !== firstPostKey ? (
                                <Typography.Title level={2} className="MarketAccordion__title screen-reader-only">
                                    {item.title}
                                </Typography.Title>
                            ) : (
                                <>
                                    <Link
                                        to={withTribeScope(item.route, activeTribe)}
                                        className={`MarketAccordion__titleLink MarketAccordion__titleLink--${item.key.startsWith("posts-") ? "posts" : item.key}`}
                                    >
                                        <Typography.Title level={2} className="MarketAccordion__title">
                                            {item.title}
                                        </Typography.Title>
                                    </Link>
                                    {model.showBrowseAll && (
                                        <RouteButton
                                            to={withTribeScope(item.route, activeTribe)}
                                            icon={<ArrowRightOutlined />}
                                            iconPosition="end"
                                            className="MarketAccordion__browseAll"
                                            aria-label={`Browse all ${item.title.toLowerCase()}`}
                                        >
                                            Browse all
                                        </RouteButton>
                                    )}
                                </>
                            )}
                        </Flex>
                        {item.error && (
                            <Alert
                                showIcon
                                type="error"
                                message={`Could not load ${item.title.toLowerCase()}.`}
                                action={<Button onClick={item.refetch}>Retry</Button>}
                            />
                        )}
                        {item.body}
                    </section>
                </AnimatedIn>
            ))}
        </Flex>
    );
};
