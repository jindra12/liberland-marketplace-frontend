import type { PostDoc } from "../shared/post/types";

/** Stable sort: posts with equal hot scores keep the order the backends returned them in. */
export const getHotPosts = (posts: PostDoc[]) =>
    [...posts].sort((left, right) => (right.hotScore ?? 0) - (left.hotScore ?? 0));

export const isMarketAccordionSectionEnabled = (
    query: {
        isLoading: boolean;
    },
    count: number,
    minimumCount = 1,
): boolean => query.isLoading || count >= minimumCount;
