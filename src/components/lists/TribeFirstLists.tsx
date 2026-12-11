import * as React from "react";

import type { TribeMarket } from "../../marketSearch/types";
import { getMarketDistances } from "../../marketSearch/utils";
import {
    useListCompaniesQuery,
    useListJobsQuery,
    useListPostsQuery,
    useListProductsQuery,
    useListStartupsQuery,
    useTribeCompaniesQuery,
    useTribeJobsQuery,
    useTribePostsQuery,
    useTribeProductsQuery,
    useTribeStartupsQuery,
} from "../hooks";
import { activeListingWhere, currentMinute } from "../listings/utils";
import { TRIBE_FIRST_PAGE_SIZE } from "../tribeContext/constants";
import { OtherTribesDivider, ShowAllTribesButton } from "../tribeContext/TribeFirstParts";
import type { ActiveTribe } from "../tribeContext/types";
import {
    isTribeFeedDone,
    type TribeFirstSection,
    useTribeFirstFeed,
    useTribeFirstPages,
} from "../tribeContext/useTribeFirstFeed";
import { useTribeMarket } from "../tribeContext/useTribeMarket";
import { getRankedDocs } from "../tribeHome/utils";

import { CompanyListInternal } from "./CompanyListInternal";
import { JobListInternal } from "./JobListInternal";
import { PostListInternal } from "./PostListInternal";
import { ProductServiceListInternal } from "./ProductServiceListInternal";
import { StartupListInternal } from "./StartupListInternal";
import type { ListPage } from "./types";

type TribeFirstListProps = {
    tribe: ActiveTribe;
};

/** The tribe's own feed is its market's: its listings and its allies', ranked together. */
const getOwnVariables = (tribe: ActiveTribe, market: TribeMarket | undefined, page: number) => ({
    tribes: market ? getMarketDistances(market) : [{ id: tribe.id, distance: 0 }],
    page,
    limit: TRIBE_FIRST_PAGE_SIZE,
    url: tribe.serverURL,
});

/** Shapes one feed like the list query a collection list already reads, e.g. `{ Companies: { docs } }`. */
const toListQuery = <TKey extends string, TDoc>(key: TKey, section: TribeFirstSection<TDoc>) => ({
    data: { [key]: { docs: section.docs, hasNextPage: section.hasNextPage } } as Record<TKey, ListPage<TDoc>>,
    isLoading: section.isLoading,
    isFetching: section.isFetching,
    refetch: section.refetch,
});

/** Titles and separators shared by the tribe's own section and the other tribes' section. */
const getSectionProps = (tribe: ActiveTribe, noun: string, showOthers: boolean) => ({
    own: {
        title: `${noun} in ${tribe.name}`,
        filters: <ShowAllTribesButton />,
        emptyText: `No ${noun.toLowerCase()} in ${tribe.name} yet.`,
        endMessage: showOthers ? <OtherTribesDivider /> : undefined,
    },
    others: {
        title: `${noun} from other tribes`,
        titleHidden: true,
    },
});

const getPrimaryIdentity = (item: { identity?: { id: string } | null }) => (item.identity ? [item.identity.id] : []);
const getCompanyIdentity = (item: { company?: { identity?: { id: string } | null } | null }) =>
    item.company?.identity ? [item.company.identity.id] : [];

export const TribeFirstCompanyList: React.FunctionComponent<TribeFirstListProps> = ({ tribe }) => {
    const pages = useTribeFirstPages("companies", tribe);
    const { market, isLoading: isMarketLoading } = useTribeMarket(tribe);
    const ownQuery = useTribeCompaniesQuery(getOwnVariables(tribe, market, pages.own.page), {
        enabled: !isMarketLoading,
    });
    const ownHasNextPage = Boolean(ownQuery.data?.TribeCompanies?.hasNextPage);
    const othersQuery = useListCompaniesQuery(
        { limit: TRIBE_FIRST_PAGE_SIZE, page: pages.others.page },
        { enabled: !isMarketLoading && isTribeFeedDone(ownQuery, ownHasNextPage) },
    );
    const feed = useTribeFirstFeed({
        tribe,
        market,
        isMarketLoading,
        pages,
        own: { docs: getRankedDocs(ownQuery.data?.TribeCompanies?.docs), hasNextPage: ownHasNextPage, query: ownQuery },
        others: {
            docs: othersQuery.data?.Companies?.docs,
            hasNextPage: Boolean(othersQuery.data?.Companies?.hasNextPage),
            query: othersQuery,
        },
        getIdentityIds: getPrimaryIdentity,
    });
    const sections = getSectionProps(tribe, "Companies", feed.showOthers);

    return (
        <>
            <CompanyListInternal
                query={toListQuery("Companies", feed.own)}
                page={feed.own.page}
                setPage={feed.own.setPage}
                {...sections.own}
            />
            {feed.showOthers && (
                <CompanyListInternal
                    query={toListQuery("Companies", feed.others)}
                    page={feed.others.page}
                    setPage={feed.others.setPage}
                    {...sections.others}
                />
            )}
        </>
    );
};

export const TribeFirstJobList: React.FunctionComponent<TribeFirstListProps> = ({ tribe }) => {
    const pages = useTribeFirstPages("jobs", tribe);
    const { market, isLoading: isMarketLoading } = useTribeMarket(tribe);
    const ownQuery = useTribeJobsQuery(getOwnVariables(tribe, market, pages.own.page), {
        enabled: !isMarketLoading,
    });
    const ownHasNextPage = Boolean(ownQuery.data?.TribeJobs?.hasNextPage);
    const othersQuery = useListJobsQuery(
        { limit: TRIBE_FIRST_PAGE_SIZE, page: pages.others.page },
        { enabled: !isMarketLoading && isTribeFeedDone(ownQuery, ownHasNextPage) },
    );
    const feed = useTribeFirstFeed({
        tribe,
        market,
        isMarketLoading,
        pages,
        own: { docs: getRankedDocs(ownQuery.data?.TribeJobs?.docs), hasNextPage: ownHasNextPage, query: ownQuery },
        others: {
            docs: othersQuery.data?.Jobs?.docs,
            hasNextPage: Boolean(othersQuery.data?.Jobs?.hasNextPage),
            query: othersQuery,
        },
        getIdentityIds: getCompanyIdentity,
    });
    const sections = getSectionProps(tribe, "Jobs", feed.showOthers);

    return (
        <>
            <JobListInternal query={toListQuery("Jobs", feed.own)} page={feed.own.page} setPage={feed.own.setPage} {...sections.own} />
            {feed.showOthers && (
                <JobListInternal
                    query={toListQuery("Jobs", feed.others)}
                    page={feed.others.page}
                    setPage={feed.others.setPage}
                    {...sections.others}
                />
            )}
        </>
    );
};

export const TribeFirstProductList: React.FunctionComponent<TribeFirstListProps> = ({ tribe }) => {
    const pages = useTribeFirstPages("products", tribe);
    const { market, isLoading: isMarketLoading } = useTribeMarket(tribe);
    const ownQuery = useTribeProductsQuery(getOwnVariables(tribe, market, pages.own.page), {
        enabled: !isMarketLoading,
    });
    const ownHasNextPage = Boolean(ownQuery.data?.TribeProducts?.hasNextPage);
    const othersQuery = useListProductsQuery(
        { limit: TRIBE_FIRST_PAGE_SIZE, page: pages.others.page, where: activeListingWhere(currentMinute()) },
        { enabled: !isMarketLoading && isTribeFeedDone(ownQuery, ownHasNextPage) },
    );
    const feed = useTribeFirstFeed({
        tribe,
        market,
        isMarketLoading,
        pages,
        own: { docs: getRankedDocs(ownQuery.data?.TribeProducts?.docs), hasNextPage: ownHasNextPage, query: ownQuery },
        others: {
            docs: othersQuery.data?.Products?.docs,
            hasNextPage: Boolean(othersQuery.data?.Products?.hasNextPage),
            query: othersQuery,
        },
        getIdentityIds: getCompanyIdentity,
    });
    const sections = getSectionProps(tribe, "Products / Services", feed.showOthers);

    return (
        <>
            <ProductServiceListInternal
                source="static"
                products={feed.own.docs}
                hasNextPage={feed.own.hasNextPage}
                isLoading={feed.own.isLoading}
                refetch={feed.own.refetch}
                page={feed.own.page}
                setPage={feed.own.setPage}
                {...sections.own}
            />
            {feed.showOthers && (
                <ProductServiceListInternal
                    source="static"
                    products={feed.others.docs}
                    hasNextPage={feed.others.hasNextPage}
                    isLoading={feed.others.isLoading}
                    refetch={feed.others.refetch}
                    page={feed.others.page}
                    setPage={feed.others.setPage}
                    hideIdentityFilter
                    {...sections.others}
                />
            )}
        </>
    );
};

export const TribeFirstStartupList: React.FunctionComponent<TribeFirstListProps> = ({ tribe }) => {
    const pages = useTribeFirstPages("ventures", tribe);
    const { market, isLoading: isMarketLoading } = useTribeMarket(tribe);
    const ownQuery = useTribeStartupsQuery(getOwnVariables(tribe, market, pages.own.page), {
        enabled: !isMarketLoading,
    });
    const ownHasNextPage = Boolean(ownQuery.data?.TribeStartups?.hasNextPage);
    const othersQuery = useListStartupsQuery(
        { limit: TRIBE_FIRST_PAGE_SIZE, page: pages.others.page },
        { enabled: !isMarketLoading && isTribeFeedDone(ownQuery, ownHasNextPage) },
    );
    const feed = useTribeFirstFeed({
        tribe,
        market,
        isMarketLoading,
        pages,
        own: { docs: getRankedDocs(ownQuery.data?.TribeStartups?.docs), hasNextPage: ownHasNextPage, query: ownQuery },
        others: {
            docs: othersQuery.data?.Startups?.docs,
            hasNextPage: Boolean(othersQuery.data?.Startups?.hasNextPage),
            query: othersQuery,
        },
        getIdentityIds: getPrimaryIdentity,
    });
    const sections = getSectionProps(tribe, "Ventures", feed.showOthers);

    return (
        <>
            <StartupListInternal
                query={toListQuery("Startups", feed.own)}
                page={feed.own.page}
                setPage={feed.own.setPage}
                {...sections.own}
            />
            {feed.showOthers && (
                <StartupListInternal
                    query={toListQuery("Startups", feed.others)}
                    page={feed.others.page}
                    setPage={feed.others.setPage}
                    {...sections.others}
                />
            )}
        </>
    );
};

export const TribeFirstPostList: React.FunctionComponent<TribeFirstListProps> = ({ tribe }) => {
    const pages = useTribeFirstPages("posts", tribe);
    const { market, isLoading: isMarketLoading } = useTribeMarket(tribe);
    const ownQuery = useTribePostsQuery(getOwnVariables(tribe, market, pages.own.page), {
        enabled: !isMarketLoading,
    });
    const ownHasNextPage = Boolean(ownQuery.data?.TribePosts?.hasNextPage);
    const othersQuery = useListPostsQuery(
        { limit: TRIBE_FIRST_PAGE_SIZE, page: pages.others.page },
        { enabled: !isMarketLoading && isTribeFeedDone(ownQuery, ownHasNextPage) },
    );
    const feed = useTribeFirstFeed({
        tribe,
        market,
        isMarketLoading,
        pages,
        own: { docs: getRankedDocs(ownQuery.data?.TribePosts?.docs), hasNextPage: ownHasNextPage, query: ownQuery },
        others: {
            docs: othersQuery.data?.Posts?.docs,
            hasNextPage: Boolean(othersQuery.data?.Posts?.hasNextPage),
            query: othersQuery,
        },
        getIdentityIds: getCompanyIdentity,
    });
    const sections = getSectionProps(tribe, "Posts", feed.showOthers);

    return (
        <div className="PostList">
            <PostListInternal
                items={feed.own.docs}
                hasMore={feed.own.hasNextPage}
                loading={feed.own.isLoading}
                next={() => feed.own.setPage(feed.own.page + 1)}
                refetch={feed.own.refetch}
                {...sections.own}
            />
            {feed.showOthers && (
                <PostListInternal
                    items={feed.others.docs}
                    hasMore={feed.others.hasNextPage}
                    loading={feed.others.isLoading}
                    next={() => feed.others.setPage(feed.others.page + 1)}
                    refetch={feed.others.refetch}
                    {...sections.others}
                />
            )}
        </div>
    );
};
