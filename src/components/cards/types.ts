import * as React from "react";

import type { DislikeMutation, LikeMutation } from "../shared/Like/types";

export type SplashCardItemProps = {
    id: string;
    detailPath: string;
    title: React.ReactNode;
    /** Photo across the top of the card (products). */
    cover?: React.ReactNode;
    /** Logo or initial beside the title. */
    avatar?: React.ReactNode;
    /** Price, tribe and similar tags, shown on the like button's row. */
    meta?: React.ReactNode;
    liked?: boolean | null;
    likeCount?: number | null;
    serverURL?: string | null;
    likeActions: {
        likeMutation: LikeMutation;
        dislikeMutation: DislikeMutation;
    };
    actions: React.ReactNode;
    children?: React.ReactNode;
};

export type SplashCardProps<TItem extends { id: string }> = {
    className: string;
    items: TItem[];
    loading?: boolean;
    renderItem: (item: TItem) => React.ReactNode;
};
