import * as React from "react";

import { type Location, useLocation, useNavigationType } from "react-router-dom";

export type NavigationOrigin = Pick<Location, "pathname" | "search">;

const NavigationOriginContext = React.createContext<NavigationOrigin | undefined>(undefined);

/**
 * Remembers, per history entry, the in-app page it was opened from. The entry before a pushed one is always
 * that page, so a back button can step back in history instead of jumping to a fixed list.
 */
export const NavigationOriginProvider: React.FunctionComponent<React.PropsWithChildren> = (props) => {
    const location = useLocation();
    const navigationType = useNavigationType();
    const previous = React.useRef<Location | undefined>(undefined);
    const [origins, setOrigins] = React.useState<ReadonlyMap<string, NavigationOrigin>>(() => new Map());

    React.useLayoutEffect(() => {
        const from = previous.current;
        previous.current = location;
        if (!from || from.key === location.key) {
            return;
        }

        const origin =
            navigationType === "PUSH"
                ? { pathname: from.pathname, search: from.search }
                : navigationType === "REPLACE"
                  ? origins.get(from.key)
                  : undefined;
        if (origin && !origins.has(location.key)) {
            setOrigins((current) => new Map(current).set(location.key, origin));
        }
    }, [location, navigationType, origins]);

    return (
        <NavigationOriginContext.Provider value={origins.get(location.key)}>
            {props.children}
        </NavigationOriginContext.Provider>
    );
};

/** The in-app page the current history entry was opened from, if it was opened from one. */
export const useNavigationOrigin = () => React.useContext(NavigationOriginContext);
