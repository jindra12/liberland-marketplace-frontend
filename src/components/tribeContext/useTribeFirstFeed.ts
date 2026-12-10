import * as React from "react";

import { useAccumulatedDocs } from "../../hooks/useAccumulatedDocs";
import { useListPage } from "../../hooks/useListPage";
import type { TribeMarket } from "../../marketSearch/types";
import type { SourceQualifiedEntity } from "../query/types";

import type { ActiveTribe } from "./types";
import { isTribeItem } from "./utils";

type FeedQuery = {
    isLoading: boolean;
    isFetching: boolean;
    refetch: () => void | Promise<unknown>;
};

type FeedPage<TDoc> = {
    /** The docs of the current page only. */
    docs: TDoc[] | undefined;
    hasNextPage: boolean;
    query: FeedQuery;
};

export type TribeFirstSection<TDoc> = FeedQuery & {
    docs: TDoc[];
    hasNextPage: boolean;
    page: number;
    setPage: (page: number) => void;
};

/** Pages for the tribe's own feed and for the other tribes after it, kept apart so each loads in order. */
export const useTribeFirstPages = (scope: string, tribe: ActiveTribe) => {
    const own = useListPage(`tribe-first-${scope}-${tribe.id}`, tribe.serverURL);
    const others = useListPage(`tribe-first-${scope}-others-${tribe.id}`);

    return { own, others };
};

/** The other tribes' feed starts once the tribe's own feed has nothing more to load. */
export const isTribeFeedDone = (query: FeedQuery, hasNextPage: boolean) => !query.isLoading && !hasNextPage;

/**
 * Lists the tribe market's items (the tribe's and its allies') first, then every other item. The market's items are
 * dropped from the second feed, which then skips ahead past pages that held nothing else.
 */
export const useTribeFirstFeed = <TDoc extends SourceQualifiedEntity>(options: {
    tribe: ActiveTribe;
    /** The tribe and its allies; the tribe alone until they load. */
    market: TribeMarket | undefined;
    isMarketLoading: boolean;
    pages: ReturnType<typeof useTribeFirstPages>;
    own: FeedPage<TDoc>;
    others: FeedPage<TDoc>;
    getIdentityIds: (doc: TDoc) => string[];
}) => {
    const { tribe, market, isMarketLoading, pages, own, others, getIdentityIds } = options;
    const marketTribes = market ? [market.tribe, ...market.allies] : [tribe];
    const showOthers = !isMarketLoading && isTribeFeedDone(own.query, own.hasNextPage);
    const isOtherTribeItem = (doc: TDoc) =>
        !marketTribes.some((marketTribe) =>
            isTribeItem(marketTribe, doc.serverURL || doc.company?.serverURL, getIdentityIds(doc)),
        );
    const ownDocs = useAccumulatedDocs(own.docs, pages.own.page);
    const otherDocs = useAccumulatedDocs(others.docs, pages.others.page).filter(isOtherTribeItem);
    const pageAddsNothing = Boolean(others.docs?.length) && !others.docs!.some(isOtherTribeItem);
    const { page: othersPage, setPage: setOthersPage } = pages.others;

    React.useEffect(() => {
        if (showOthers && pageAddsNothing && others.hasNextPage && !others.query.isFetching) {
            setOthersPage(othersPage + 1);
        }
    }, [others.hasNextPage, others.query.isFetching, othersPage, pageAddsNothing, setOthersPage, showOthers]);

    const toSection = (feed: FeedPage<TDoc>, docs: TDoc[], page: typeof pages.own): TribeFirstSection<TDoc> => ({
        docs,
        hasNextPage: feed.hasNextPage,
        isLoading: feed.query.isLoading,
        isFetching: feed.query.isFetching,
        refetch: feed.query.refetch,
        page: page.page,
        setPage: page.setPage,
    });

    return {
        showOthers,
        own: { ...toSection(own, ownDocs, pages.own), isLoading: own.query.isLoading || isMarketLoading },
        others: toSection(others, otherDocs, pages.others),
    };
};
