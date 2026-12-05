import type { PostDoc } from "../shared/post/types";

/** Stable sort: posts with equal hot scores keep the order the backends returned them in. */
export const getHotPosts = (posts: PostDoc[]) =>
    [...posts].sort((left, right) => (right.hotScore ?? right.likeCount ?? 0) - (left.hotScore ?? left.likeCount ?? 0));

export const isMarketAccordionSectionEnabled = (
    query: {
        isLoading: boolean;
        error?: Error | null;
    },
    count: number,
    minimumCount = 1,
): boolean => query.isLoading || Boolean(query.error) || count >= minimumCount;
