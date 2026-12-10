import type { TrackAnalyticsEventMutation } from "../../generated/graphql";

export type AnalyticsEventOptions = {
    targetUrl?: string;
};

export type AnalyticsPagePayload = {
    options?: AnalyticsEventOptions;
    properties: {
        route: string;
    };
};

export type AnalyticsGraphqlTrackPayload = {
    event: string;
    options?: AnalyticsEventOptions;
    properties: {
        durationMs: number;
        errorMessage?: string;
        operationName: string;
        operationType: string;
        route: string;
        success: boolean;
        variables?: object;
    };
};

export type AnalyticsRuntimeErrorTrackPayload = {
    event: "runtime.error";
    options?: AnalyticsEventOptions;
    properties: {
        boundary: "app" | "route";
        componentStack: string;
        message: string;
        name: string;
        route: string;
        stack?: string;
    };
};

/** One search on the site, for the admin search demand report; `resultCount` 0 marks demand nothing met. */
export type AnalyticsSearchTrackPayload = {
    event: "search";
    options?: AnalyticsEventOptions;
    properties: {
        query: string;
        source: "web";
        tool: string;
        resultCount: number;
        tribe?: string;
        route?: string;
    };
};

export type AnalyticsTrackPayload =
    | AnalyticsGraphqlTrackPayload
    | AnalyticsRuntimeErrorTrackPayload
    | AnalyticsSearchTrackPayload;

export type AnalyticsMutationEvent = {
    metadata?: Record<string, unknown>;
    route?: string;
    targetUrl?: string;
    type: string;
};
export type AnalyticsIdentitiesByBackend = Record<
    string,
    Pick<TrackAnalyticsEventMutation["trackAnalyticsEvent"]["analytics"], "distinctId" | "sessionId">
>;
