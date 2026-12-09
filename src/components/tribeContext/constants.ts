import { routes } from "../../routes";

export const ACTIVE_TRIBE_STORAGE_KEY = "nswap.activeTribe";
export const TRIBE_PARAM = "tribe";
export const TRIBE_SERVER_PARAM = "tribeServer";
export const TRIBE_FIRST_PAGE_SIZE = 20;

/** Collection pages that list a tribe's own items first while browsing within it. */
export const TRIBE_SCOPED_ROUTES = [
    routes.jobs.route,
    routes.productsServices.route,
    routes.companies.route,
    routes.ventures.route,
    routes.posts.route,
];
