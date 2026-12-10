import * as React from "react";

import { Link } from "react-router-dom";

import { Flex, Grid, Image, Typography } from "antd";

import { Post } from "../../generated/graphql";
import { routes } from "../../routes";
import { formatPrettyDate } from "../../utils/date";
import { Like } from "../shared/Like/Like";
import type { DislikeMutation, LikeMutation } from "../shared/Like/types";
import { PostDoc } from "../shared/post/types";
import { getPostExcerpt, getPostOwnImageUrl } from "../shared/post/utils";

export interface PostNewsItemProps {
    post: PostDoc;
    likeMutation: LikeMutation;
    dislikeMutation: DislikeMutation;
}

/**
 * One news row: headline and two-line teaser with the post's own picture on the right if it has one, then source, date
 * and likes across the full row, so the like button sits in the same place whether or not the post has a picture.
 */
export const PostNewsItem: React.FunctionComponent<PostNewsItemProps> = (props) => {
    const { md } = Grid.useBreakpoint();
    const detailPath = routes.posts.detail.getLink(props.post as Post);
    const imageSrc = getPostOwnImageUrl(props.post);
    const excerpt = getPostExcerpt(props.post);
    const date = formatPrettyDate(props.post.publishedAt || props.post.createdAt);

    return (
        <Flex vertical gap={6} className="PostNews">
            <Flex justify="space-between" align="start" gap={md ? 24 : 16} className="PostNews__main">
                <Flex vertical gap={6} className="PostNews__text">
                    <Link to={detailPath} className="PostNews__titleLink">
                        <Typography.Title level={3} className="PostNews__title">
                            {props.post.title}
                        </Typography.Title>
                    </Link>
                    {excerpt && (
                        <Typography.Paragraph ellipsis={{ rows: 2 }} className="PostNews__excerpt">
                            {excerpt}
                        </Typography.Paragraph>
                    )}
                </Flex>
                {imageSrc && (
                    <Link to={detailPath} className="PostNews__thumbLink" aria-label={props.post.title ?? "Post"}>
                        <Image preview={false} src={imageSrc} alt="" className="PostNews__thumb" />
                    </Link>
                )}
            </Flex>
            <Flex align="center" gap={8} className="PostNews__meta">
                {props.post.company?.name && (
                    <Link to={routes.companies.detail.getLink(props.post.company)} className="PostNews__source">
                        {props.post.company.name}
                    </Link>
                )}
                {props.post.company?.name && date && (
                    <Typography.Text aria-hidden className="PostNews__separator">
                        ·
                    </Typography.Text>
                )}
                {date && <Typography.Text className="PostNews__date">{date}</Typography.Text>}
                <Like
                    id={props.post.id}
                    liked={props.post.hasLiked}
                    likeCount={props.post.likeCount ?? 0}
                    serverURL={props.post.serverURL}
                    likeMutation={props.likeMutation}
                    dislikeMutation={props.dislikeMutation}
                    className="PostNews__like"
                />
            </Flex>
        </Flex>
    );
};
