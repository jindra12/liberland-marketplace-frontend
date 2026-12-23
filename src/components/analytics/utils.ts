import type { TrackAnalyticsEventMutationVariables } from "../../generated/graphql";

import { ANALYTICS_OPERATION_PREFIX } from "./constants";
import type { AnalyticsIdentitiesByBackend, AnalyticsMutationEvent } from "./types";

export const sanitizeAnalyticsRoute = (route: string): string => route.split(/[?#]/)[0];

export const isAnalyticsOperation = (operationName: string) => operationName.startsWith(ANALYTICS_OPERATION_PREFIX);

export const toAnalyticsInput = (
    event: AnalyticsMutationEvent,
    identity: AnalyticsIdentitiesByBackend[string] | undefined,
): TrackAnalyticsEventMutationVariables["input"] => ({
    type: event.type,
    distinctId: identity?.distinctId,
    sessionId: identity?.sessionId,
    metadata: event.metadata,
    route: event.route ? sanitizeAnalyticsRoute(event.route) : undefined,
});

/**
 * One request for several events: the existing `trackAnalyticsEvent` mutation, aliased once per event. Every backend
 * version accepts it, since it needs no new schema.
 */
export const buildTrackAnalyticsBatchDocument = (count: number) => {
    const indexes = Array.from({ length: count }, (_, index) => index);
    const variables = indexes.map((index) => `$e${index}: AnalyticsTrackInput!`).join(", ");
    const fields = indexes
        .map((index) => `e${index}: trackAnalyticsEvent(input: $e${index}) { analytics { distinctId sessionId } }`)
        .join("\n");
    return `mutation ${ANALYTICS_OPERATION_PREFIX}s(${variables}) {\n${fields}\n}`;
};
