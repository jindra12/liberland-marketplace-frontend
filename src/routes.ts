import type { Comment, Company, Identity, Job, Post, Product, Startup } from "./generated/graphql";
import type { URL } from "./types";

import type { PostRelatedTarget } from "./components/shared/post/types";
import { isDefaultBackendUrl } from "./backendUrl";

export const encodeServerUrlSegment = (value: string) => {
    return Buffer.from(value, "utf8").toString("hex");
};

export const decodeServerUrlSegment = (value: string) => {
    if (!value || value.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(value)) {
        return "";
    }

    return Buffer.from(value, "hex").toString("utf8");
};

const home = {
    route: "/",
    getLink: () => "/",
};

const jobs = {
    route: "/jobs",
    getLink: () => "/jobs",
    detail: {
        route: "/jobs/:id/:serverUrl",
        getLink: (job: Job) => `/jobs/${job.id}/${encodeServerUrlSegment(job.serverURL ?? "")}`,
    },
    edit: {
        route: "/jobs/edit/:id/:serverUrl",
        getLink: (job: Job) => `/jobs/edit/${job.id}/${encodeServerUrlSegment(job.serverURL ?? "")}`,
    },
};

const rents = {
    route: "/rents",
    getLink: () => "/rents",
};

const events = {
    route: "/events",
    getLink: () => "/events",
};

const companies = {
    route: "/companies",
    getLink: () => "/companies",
    detail: {
        route: "/companies/:id/:serverUrl",
        getLink: (company: Pick<Company, "id" | "serverURL">) =>
            `/companies/${company.id}/${encodeServerUrlSegment(company.serverURL ?? "")}`,
    },
    edit: {
        route: "/companies/edit/:id/:serverUrl",
        getLink: (company: Pick<Company, "id" | "serverURL">) =>
            `/companies/edit/${company.id}/${encodeServerUrlSegment(company.serverURL ?? "")}`,
    },
};

type TribeLinkTarget = Pick<Identity, "id" | "serverURL"> & { slug?: string | null };

/** The readable tribe homepage path (/tribes/liberland), when the tribe lives on the default backend and has a slug. */
export const getTribeSlugPath = (identity: TribeLinkTarget): string | undefined =>
    identity.slug && isDefaultBackendUrl(identity.serverURL) ? `/tribes/${encodeURIComponent(identity.slug)}` : undefined;

/** The readable tribe profile path (/tribes/liberland/detail), under the same conditions as the homepage path. */
export const getTribeSlugDetailPath = (identity: TribeLinkTarget): string | undefined => {
    const homePath = getTribeSlugPath(identity);
    return homePath ? `${homePath}/detail` : undefined;
};

const tribes = {
    route: "/tribes",
    getLink: () => "/tribes",
    detail: {
        route: "/tribes/:id/:serverUrl",
        slugRoute: "/tribes/:slug/detail",
        getLink: (identity: TribeLinkTarget) =>
            getTribeSlugDetailPath(identity) ?? `/tribes/${identity.id}/${encodeServerUrlSegment(identity.serverURL ?? "")}`,
    },
    home: {
        route: "/tribes/:id/:serverUrl/home",
        slugRoute: "/tribes/:slug",
        getLink: (identity: TribeLinkTarget) =>
            getTribeSlugPath(identity) ??
            `/tribes/${identity.id}/${encodeServerUrlSegment(identity.serverURL ?? "")}/home`,
    },
};

const productsServices = {
    route: "/products-services",
    getLink: () => "/products-services",
    detail: {
        route: "/products-services/:id/:serverUrl",
        getLink: (product: Product) =>
            `/products-services/${product.id}/${encodeServerUrlSegment(product.serverURL ?? "")}`,
    },
    edit: {
        route: "/products-services/edit/:id/:serverUrl",
        getLink: (product: Product) =>
            `/products-services/edit/${product.id}/${encodeServerUrlSegment(product.serverURL ?? "")}`,
    },
};

const posts = {
    route: "/posts",
    getLink: () => "/posts",
    detail: {
        route: "/posts/:id/:serverUrl",
        getLink: (post: Post) =>
            `/posts/${post.id}/${encodeServerUrlSegment(post.serverURL || post.company?.serverURL || "")}`,
    },
    edit: {
        route: "/posts/edit/:id/:serverUrl",
        getLink: (post: Post) =>
            `/posts/edit/${post.id}/${encodeServerUrlSegment(post.serverURL || post.company?.serverURL || "")}`,
    },
    relatedTarget: {
        getLink: (related: PostRelatedTarget) => {
            const value = related?.value;
            if (!value) {
                return "";
            }

            switch (value.__typename) {
                case "Post":
                    return posts.detail.getLink(value as Post);
                case "Company":
                    return companies.detail.getLink(value as Company);
                case "Job":
                    return jobs.detail.getLink(value as Job);
                case "Product":
                    return productsServices.detail.getLink(value as Product);
                case "Identity":
                    return tribes.detail.getLink(value);
                case "Startup":
                    return ventures.detail.getLink(value as Startup);
            }

            return "";
        },
    },
};

const syndication = {
    route: "/syndication",
    getLink: () => "/syndication",
    detail: {
        route: "/syndication/:id/:serverUrl",
        getLink: (entry: URL) =>
            `/syndication/${encodeURIComponent(entry.value)}/${encodeServerUrlSegment(entry.value)}`,
    },
};

const syndicate = {
    route: "/syndicate",
    getLink: () => "/syndicate",
};

const profile = {
    route: "/profile",
    getLink: () => "/profile",
};

const publish = {
    route: "/publish",
    getLink: () => "/publish",
};

const cart = {
    route: "/cart",
    getLink: () => "/cart",
};

const order = {
    route: "/order",
    getLink: () => "/order",
};

const orders = {
    route: "/orders",
    getLink: () => "/orders",
};

const pay = {
    route: "/pay",
    getLink: () => "/pay",
};

const ventures = {
    route: "/ventures",
    getLink: () => "/ventures",
    detail: {
        route: "/ventures/:id/:serverUrl",
        getLink: (startup: Startup) => `/ventures/${startup.id}/${encodeServerUrlSegment(startup.serverURL ?? "")}`,
    },
    edit: {
        route: "/ventures/edit/:id/:serverUrl",
        getLink: (startup: Startup) =>
            `/ventures/edit/${startup.id}/${encodeServerUrlSegment(startup.serverURL ?? "")}`,
    },
};

const listBusiness = {
    route: "/list",
    getLink: () => "/list",
    confirm: {
        route: "/list/confirm",
        getLink: () => "/list/confirm",
    },
};

const searchDemand = {
    route: "/search-demand",
    getLink: () => "/search-demand",
};

const unsubscribe = {
    route: "/unsubscribe",
    getLink: () => "/unsubscribe",
};

const authCallback = {
    route: "/auth/callback",
    getLink: () => "/auth/callback",
};

const comments = {
    detail: {
        route: "/comments/:id/:serverUrl",
        getLink: (comment: Comment) => `/comments/${comment.id}/${encodeServerUrlSegment(comment.serverUrl ?? "")}`,
    },
};

export const routes = {
    home,
    jobs,
    companies,
    tribes,
    productsServices,
    rents,
    events,
    posts,
    syndication,
    syndicate,
    profile,
    publish,
    cart,
    order,
    orders,
    pay,
    ventures,
    unsubscribe,
    searchDemand,
    listBusiness,
    authCallback,
    comments,
} as const;
