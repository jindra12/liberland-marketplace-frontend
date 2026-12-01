import type { PostDoc } from "../shared/post/types";

/** Stable sort: posts with equal likes keep the order the backends returned them in. */
export const getPopularPosts = (posts: PostDoc[]) =>
    [...posts].sort((left, right) => (right.likeCount ?? 0) - (left.likeCount ?? 0));

export const isMarketAccordionSectionEnabled = (
    query: {
        isLoading: boolean;
    },
    count: number,
    minimumCount = 1,
): boolean => query.isLoading || count >= minimumCount;
