import * as React from "react";

import { AppList } from "../AppList";
import { useDislikePostMutation, useLikePostMutation } from "../hooks";
import { getSourceQualifiedEntityKey } from "../query/utils";
import { PostDoc } from "../shared/post/types";

import { PostNewsItem } from "./PostNewsItem";

export interface PostListInternalProps {
    items: PostDoc[];
    hasMore: boolean;
    loading?: boolean;
    next: () => void;
    refetch: () => void;
    endMessage?: React.ReactNode;
    emptyText?: React.ReactNode;
    scrollableTarget?: string;
    titleHidden?: boolean;
    title?: string;
    filters?: React.ReactNode;
}

export const PostListInternal: React.FunctionComponent<PostListInternalProps> = (props) => {
    const likeMutation = useLikePostMutation();
    const dislikeMutation = useDislikePostMutation();

    return (
        <AppList
            rowKey={getSourceQualifiedEntityKey}
            hasMore={props.hasMore}
            items={props.items}
            next={props.next}
            refetch={props.refetch}
            loading={Boolean(props.loading) && props.items.length === 0}
            title={props.title ?? "Posts"}
            filters={props.filters}
            emptyText={props.emptyText}
            endMessage={props.endMessage}
            scrollableTarget={props.scrollableTarget}
            titleHidden={props.titleHidden}
            renderItem={{
                body: (post) => (
                    <PostNewsItem post={post} likeMutation={likeMutation} dislikeMutation={dislikeMutation} />
                ),
            }}
        />
    );
};
