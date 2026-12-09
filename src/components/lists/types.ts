import type * as React from "react";

export type ListPage<TDoc> = {
    docs: TDoc[];
    hasNextPage: boolean;
};

/** The part of a list query a collection list reads; a tribe-first list builds it from two feeds. */
export type ListQueryState<TData> = {
    data?: TData | null;
    isLoading: boolean;
    isFetching: boolean;
    refetch: () => void | Promise<unknown>;
};

/** Lets a caller show one collection list as a titled section of a larger page. */
export type ListSectionProps = {
    title?: string;
    titleHidden?: boolean;
    filters?: React.ReactNode;
    endMessage?: React.ReactNode;
    emptyText?: React.ReactNode;
};
