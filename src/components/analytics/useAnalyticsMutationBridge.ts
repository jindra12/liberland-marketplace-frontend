import { useEffect, useRef } from "react";
import { useAnalytics } from "use-analytics";
import useLocalStorage from "use-local-storage";
import type { TrackAnalyticsEventMutation, TrackAnalyticsEventMutationVariables } from "../../generated/graphql";
import { BACKEND_URL, getAccessToken, gqlFetcher } from "../../gqlFetcher";
import {
    ANALYTICS_FLUSH_IDLE_MS,
    ANALYTICS_FLUSH_MAX_DELAY_MS,
    ANALYTICS_IDENTITIES_KEY,
    ANALYTICS_MAX_BATCH_SIZE,
} from "./constants";
import type { AnalyticsIdentitiesByBackend, AnalyticsMutationEvent, AnalyticsPagePayload, AnalyticsTrackPayload } from "./types";
import { buildTrackAnalyticsBatchDocument, toAnalyticsInput } from "./utils";

type BatchResult = Record<string, Pick<TrackAnalyticsEventMutation["trackAnalyticsEvent"], "analytics">>;
type BatchVariables = Record<string, TrackAnalyticsEventMutationVariables["input"]>;
type BatchResponse = { data?: BatchResult; errors?: { message: string }[] };

/** Keepalive requests may carry at most 64 KB in total. */
const KEEPALIVE_BODY_LIMIT = 60_000;

/**
 * With keepalive the request still reaches the backend after the page closes, so events queued when a visitor (or an
 * agent) leaves are not lost. A browser that refuses it (body too large, or no keepalive with a CORS preflight) gets a
 * normal request instead.
 */
const postBatch = async (url: string, variables: BatchVariables, keepalive: boolean): Promise<BatchResult> => {
    const query = buildTrackAnalyticsBatchDocument(Object.keys(variables).length);
    const body = JSON.stringify({ query, variables });
    if (keepalive && body.length < KEEPALIVE_BODY_LIMIT) {
        const token = getAccessToken(url);
        const response = await fetch(`${url}/api/graphql`, {
            method: "POST",
            keepalive: true,
            headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body,
        }).catch(() => undefined);
        if (response) {
            const result = (await response.json()) as BatchResponse;
            if (result.errors?.length) {
                throw new Error(result.errors[0].message);
            }
            return result.data || {};
        }
    }
    return gqlFetcher<BatchResult, BatchVariables>(query, variables, undefined, url)();
};

/**
 * Sends analytics events to their backends in batches. Every GraphQL request is tracked, so sending each event on its
 * own doubled a page's requests. A batch goes out once events stop arriving, and at once when the page is hidden or closed. Events for one backend go out in order; until that backend has issued a visitor
 * identity, the first event goes alone so the rest carry its identity instead of each minting a new one.
 */
export const useAnalyticsMutationBridge = () => {
    const analytics = useAnalytics();
    const [identities, setIdentities] = useLocalStorage<AnalyticsIdentitiesByBackend>(ANALYTICS_IDENTITIES_KEY, {});
    const identitiesRef = useRef<AnalyticsIdentitiesByBackend>(identities || {});
    const setIdentitiesRef = useRef(setIdentities);
    setIdentitiesRef.current = setIdentities;

    useEffect(() => {
        identitiesRef.current = { ...identitiesRef.current, ...identities };
    }, [identities]);

    useEffect(() => {
        const queues = new Map<string, AnalyticsMutationEvent[]>();
        const chains = new Map<string, Promise<void>>();
        let timer: ReturnType<typeof setTimeout> | undefined;
        let firstQueuedAt: number | undefined;

        const send = async (url: string, events: AnalyticsMutationEvent[], keepalive: boolean) => {
            const identity = identitiesRef.current[url];
            const variables: BatchVariables = Object.fromEntries(
                events.map((event, index) => [`e${index}`, toAnalyticsInput(event, identity)]),
            );
            try {
                const result = await postBatch(url, variables, keepalive);
                const next = result.e0?.analytics;
                const current = identitiesRef.current[url];
                if (!next || (current?.distinctId === next.distinctId && current.sessionId === next.sessionId)) {
                    return;
                }
                const value = { distinctId: next.distinctId, sessionId: next.sessionId };
                identitiesRef.current = { ...identitiesRef.current, [url]: value };
                setIdentitiesRef.current((stored) => ({ ...stored, [url]: value }));
            } catch (error) {
                console.error(`Failed to send ${events.length} analytics event(s).`, error);
            }
        };

        const flushBackend = (url: string, keepalive: boolean) => {
            const events = queues.get(url)?.splice(0) || [];
            if (!events.length) {
                return;
            }
            if (keepalive) {
                // The page may be closing, so these cannot wait for earlier requests to finish.
                for (let start = 0; start < events.length; start += ANALYTICS_MAX_BATCH_SIZE) {
                    void send(url, events.slice(start, start + ANALYTICS_MAX_BATCH_SIZE), true);
                }
                return;
            }
            const previous = chains.get(url) || Promise.resolve();
            chains.set(
                url,
                previous.then(async () => {
                    let rest = events;
                    if (!identitiesRef.current[url]) {
                        await send(url, rest.slice(0, 1), false);
                        rest = rest.slice(1);
                    }
                    for (let start = 0; start < rest.length; start += ANALYTICS_MAX_BATCH_SIZE) {
                        await send(url, rest.slice(start, start + ANALYTICS_MAX_BATCH_SIZE), false);
                    }
                }),
            );
        };

        const flush = (keepalive: boolean) => {
            clearTimeout(timer);
            timer = undefined;
            firstQueuedAt = undefined;
            queues.forEach((_, url) => flushBackend(url, keepalive));
        };

        const enqueue = (event: AnalyticsMutationEvent) => {
            const url = event.targetUrl || BACKEND_URL;
            queues.set(url, [...(queues.get(url) || []), event]);
            const now = Date.now();
            firstQueuedAt ??= now;
            clearTimeout(timer);
            timer = setTimeout(
                () => flush(false),
                Math.min(ANALYTICS_FLUSH_IDLE_MS, firstQueuedAt + ANALYTICS_FLUSH_MAX_DELAY_MS - now),
            );
        };

        const flushOnExit = () => flush(true);
        const flushWhenHidden = () => {
            if (document.visibilityState === "hidden") {
                flush(true);
            }
        };

        const unsubscribePage = analytics.on("page", ({ payload }: { payload: AnalyticsPagePayload }) => {
            enqueue({ type: "pageview", route: payload.properties.route, targetUrl: payload.options?.targetUrl });
        });
        const unsubscribeTrack = analytics.on("track", ({ payload }: { payload: AnalyticsTrackPayload }) => {
            const { route, ...metadata } = payload.properties;
            enqueue({ type: payload.event, route, metadata, targetUrl: payload.options?.targetUrl });
        });
        document.addEventListener("visibilitychange", flushWhenHidden);
        window.addEventListener("pagehide", flushOnExit);
        return () => {
            unsubscribePage();
            unsubscribeTrack();
            document.removeEventListener("visibilitychange", flushWhenHidden);
            window.removeEventListener("pagehide", flushOnExit);
            flush(false);
        };
    }, [analytics]);
};
