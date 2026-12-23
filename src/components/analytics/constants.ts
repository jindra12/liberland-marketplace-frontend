export const ANALYTICS_IDENTITIES_KEY = "analytics.backendIdentities";
/** A batch goes out once no event has arrived for this long, so a burst (a page's queries finishing together) is one request. */
export const ANALYTICS_FLUSH_IDLE_MS = 300;
/** A batch never waits longer than this after its first event, so a short visit (an agent reading one page) is still counted. */
export const ANALYTICS_FLUSH_MAX_DELAY_MS = 1000;
export const ANALYTICS_MAX_BATCH_SIZE = 20;
/** Both the single-event document and the batch document start with this name; gqlFetcher never tracks them. */
export const ANALYTICS_OPERATION_PREFIX = "TrackAnalyticsEvent";
