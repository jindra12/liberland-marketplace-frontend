import { E_ALREADY_LOCKED, Semaphore, tryAcquire } from "async-mutex";
import {
    MAX_ACTIVE_PAGES,
    MAX_ACTIVE_PAGES_PER_CLIENT,
    MAX_ACTIVE_REQUESTS,
    MAX_ACTIVE_REQUESTS_PER_CLIENT,
} from "./constants";
import { getNetworkKey } from "./rateLimits";

/** Counts what each key holds; `enter` answers with a function that gives its place back once. */
const createHolderCount = (limit: number) => {
    const held = new Map<string, number>();
    return (key: string): (() => void) | null => {
        const count = held.get(key) ?? 0;
        if (count >= limit) {
            return null;
        }
        held.set(key, count + 1);
        const place = { taken: true };
        return () => {
            if (!place.taken) {
                return;
            }
            place.taken = false;
            const left = (held.get(key) ?? 1) - 1;
            if (left) {
                held.set(key, left);
            } else {
                held.delete(key);
            }
        };
    };
};

const createSlotPool = (capacity: number, clientCapacity: number) => {
    const slots = tryAcquire(new Semaphore(capacity));
    const enter = createHolderCount(clientCapacity);
    return async (clientKey: string): Promise<(() => void) | null> => {
        const leave = enter(getNetworkKey(clientKey));
        if (!leave) {
            return null;
        }
        try {
            const [, release] = await slots.acquire();
            return () => {
                release();
                leave();
            };
        } catch (error) {
            leave();
            if (error === E_ALREADY_LOCKED) {
                return null;
            }
            throw error;
        }
    };
};

export const acquireRequestSlot = createSlotPool(MAX_ACTIVE_REQUESTS, MAX_ACTIVE_REQUESTS_PER_CLIENT);
export const acquirePageSlot = createSlotPool(MAX_ACTIVE_PAGES, MAX_ACTIVE_PAGES_PER_CLIENT);
export const acquireNotificationSlot = createSlotPool(MAX_ACTIVE_REQUESTS, MAX_ACTIVE_REQUESTS_PER_CLIENT);
