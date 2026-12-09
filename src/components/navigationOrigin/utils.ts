import { matchPath } from "react-router-dom";

import { routes } from "../../routes";

import type { NavigationOrigin } from "./NavigationOriginContext";

export const isTribeHomePath = (pathname: string) =>
    Boolean(matchPath(routes.tribes.home.route, pathname) || matchPath(routes.tribes.home.slugRoute, pathname));

/** Names the page a back button returns to, falling back to the detail page's own list label. */
export const getBackLabel = ({
    origin,
    listRoute,
    listLabel,
    tribeName,
}: {
    origin: NavigationOrigin;
    listRoute: string;
    listLabel: string;
    tribeName?: string;
}) => {
    if (isTribeHomePath(origin.pathname)) {
        return tribeName ? `Back to ${tribeName}` : "Back to tribe homepage";
    }
    if (origin.pathname === listRoute) {
        return listLabel;
    }
    if (origin.pathname === routes.home.route) {
        return "Back home";
    }
    return "Back";
};
