import * as React from "react";

import { useLocation } from "react-router-dom";

import { routes } from "../../routes";

import { ACTIVE_TRIBE_STORAGE_KEY } from "./constants";
import type { ActiveTribe, TribeContextValue } from "./types";
import { isSameTribe, parseStoredTribe } from "./utils";

const TribeContext = React.createContext<TribeContextValue>({
    activeTribe: undefined,
    setActiveTribe: () => undefined,
});

const readStoredTribe = (): ActiveTribe | undefined => {
    try {
        return parseStoredTribe(window.sessionStorage.getItem(ACTIVE_TRIBE_STORAGE_KEY));
    } catch {
        return undefined;
    }
};

const writeStoredTribe = (tribe: ActiveTribe | undefined) => {
    try {
        if (tribe) {
            window.sessionStorage.setItem(ACTIVE_TRIBE_STORAGE_KEY, JSON.stringify(tribe));
        } else {
            window.sessionStorage.removeItem(ACTIVE_TRIBE_STORAGE_KEY);
        }
    } catch {
        // Storage can be blocked; the tribe then lasts until the next reload.
    }
};

/** Remembers the tribe being browsed for the tab, so top-level links and back buttons can stay within it. */
export const TribeContextProvider: React.FunctionComponent<React.PropsWithChildren> = (props) => {
    const location = useLocation();
    const [activeTribe, setActiveTribeState] = React.useState<ActiveTribe | undefined>(readStoredTribe);
    const setActiveTribe = React.useCallback((tribe: ActiveTribe | undefined) => {
        const isUnchanged = (current: ActiveTribe | undefined) =>
            Boolean(tribe && current && isSameTribe(current, tribe)) &&
            current?.name === tribe?.name &&
            current?.slug === tribe?.slug;
        setActiveTribeState((current) => (isUnchanged(current) ? current : tribe));
        writeStoredTribe(tribe);
    }, []);

    // The whole-marketplace homepage is the way out of a tribe.
    React.useEffect(() => {
        if (location.pathname === routes.home.route) {
            setActiveTribe(undefined);
        }
    }, [location.pathname, setActiveTribe]);

    const value = React.useMemo(() => ({ activeTribe, setActiveTribe }), [activeTribe, setActiveTribe]);

    return <TribeContext.Provider value={value}>{props.children}</TribeContext.Provider>;
};

export const useTribeContext = () => React.useContext(TribeContext);
