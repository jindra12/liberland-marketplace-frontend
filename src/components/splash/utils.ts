import { isAxiosError } from "axios";

import { gqlFetcher } from "../../gqlFetcher";
import {
    ListPostsDocument,
    type ListHotPostsQuery,
    type ListHotPostsQueryVariables,
    type ListPostsQuery,
} from "../../generated/graphql";
import type { GraphQLFailureResponse } from "../query/types";
import type { PostDoc } from "../shared/post/types";

/** Old syndicated schemas stay readable; only an unsupported ranking field triggers the fallback. */
export const fetchHotPosts: typeof gqlFetcher<ListHotPostsQuery, ListHotPostsQueryVariables> =
    (query, variables, headers, url) => async () => {
        try {
            return await gqlFetcher<ListHotPostsQuery, ListHotPostsQueryVariables>(query, variables, headers, url)();
        } catch (error) {
            const errors = isAxiosError<GraphQLFailureResponse>(error)
                ? error.response?.data?.errors || []
                : error instanceof Error
                  ? [{ message: error.message }]
                  : [];
            if (
                !errors.some((entry) => /Cannot query field ["']hotScore["'] on type ["']Post["']/.test(entry.message))
            ) {
                throw error;
            }
            return gqlFetcher<ListPostsQuery, ListHotPostsQueryVariables>(
                ListPostsDocument,
                { ...variables, sort: "-likeCount" },
                headers,
                url,
            )();
        }
    };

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
