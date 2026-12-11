import { SECTION_LINKS, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./constants";
import { marketSearchActions } from "../marketSearch/utils";
import { tribeSearchActions } from "../tribeSearch/utils";
import { buildPaginationLinks } from "./utils";
import { buildListingRelationships } from "../detailMetadata/utils";
import type { MetadataRelationships } from "../detailMetadata/types";

export type SeoConfig = {
    title: string;
    description: string;
    noIndex?: boolean;
    paginate?: boolean;
    keywords?: string[];
    buildJsonLd?: (
        canonicalPath: string,
        pageNumber?: number,
        pageData?: SeoCollectionPageData,
    ) => Record<string, unknown>[];
};

export type SeoCollectionItem = MetadataRelationships & {
    name: string;
    url: string;
    description?: string | null;
    type?: string;
    attributes?: Array<{ name: string; value: string | number | boolean }>;
};

export type SeoCollectionPageData = {
    items: SeoCollectionItem[];
    page: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
};

const buildCollectionDescription = (description: string, actions: string[]): string => {
    return `${description} On this page you can ${actions.join(", ")}.`;
};

const buildWebsiteJsonLd = (canonicalPath: string): Record<string, unknown>[] => {
    const canonicalUrl = `${SITE_URL}${canonicalPath}`;
    return [
        {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            name: SITE_NAME,
            url: SITE_URL,
            description: SITE_DESCRIPTION,
            potentialAction: [...marketSearchActions(), ...tribeSearchActions()],
        },
        {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: SITE_NAME,
            url: SITE_URL,
            description: SITE_DESCRIPTION,
        },
        {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: `${SITE_NAME} marketplace home`,
            url: canonicalUrl,
            description: "Home page for a tribe-first marketplace that merges listings from syndicated backend URLs.",
            isPartOf: {
                "@type": "WebSite",
                name: SITE_NAME,
                url: SITE_URL,
            },
        },
        {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Marketplace sections",
            itemListElement: SECTION_LINKS.map((section, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: section.name,
                url: `${SITE_URL}${section.path}`,
            })),
        },
        {
            "@context": "https://schema.org",
            "@type": "DataCatalog",
            name: `${SITE_NAME} marketplace directory`,
            description:
                "A searchable, syndicated directory of identities, companies, ventures, products and services, jobs, and posts.",
            dataset: SECTION_LINKS.filter((section) => section.path !== "/syndication").map((section) => ({
                "@type": "Dataset",
                name: section.name,
                description: section.description,
                url: `${SITE_URL}${section.path}`,
                isAccessibleForFree: true,
                spatialCoverage: "Syndicated marketplace communities",
            })),
            additionalProperty: [
                {
                    "@type": "PropertyValue",
                    name: "naturalLanguageDiscovery",
                    value: "Search by entity type, name, description, job title, location, identity affiliation, company affiliation, availability, or recency.",
                },
                {
                    "@type": "PropertyValue",
                    name: "relationships",
                    value: "Companies can have jobs, products, ventures, and posts; identities can have companies, jobs, products, and ventures.",
                },
                {
                    "@type": "PropertyValue",
                    name: "pagination",
                    value: "Directory pages continue with ?page=2, ?page=3, and higher.",
                },
            ],
        },
    ];
};

export const buildCollectionJsonLd = (
    name: string,
    path: string,
    description: string,
    keywords: string[] = [],
    searchPath: string = path,
): ((canonicalPath: string, pageNumber?: number, pageData?: SeoCollectionPageData) => Record<string, unknown>[]) => {
    return (canonicalPath: string, pageNumber?: number, pageData?: SeoCollectionPageData) => [
        {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "@id": `${SITE_URL}${canonicalPath}`,
            name:
                pageNumber && pageNumber > 1 ? `${name} | ${SITE_NAME} | Page ${pageNumber}` : `${name} | ${SITE_NAME}`,
            url: `${SITE_URL}${canonicalPath}`,
            description,
            isPartOf: {
                "@type": "WebSite",
                name: SITE_NAME,
                url: SITE_URL,
            },
            mainEntity: {
                "@type": "ItemList",
                "@id": `${SITE_URL}${canonicalPath}#items`,
                name,
                url: `${SITE_URL}${canonicalPath}`,
                itemListOrder: "https://schema.org/ItemListOrderDescending",
                numberOfItems: pageData?.totalItems,
                itemListElement: pageData?.items.map((item, index) => ({
                    "@type": "ListItem",
                    position: (pageData.page - 1) * 20 + index + 1,
                    name: item.name,
                    url: item.url,
                    item: {
                        "@type": item.type ?? "Thing",
                        "@id": item.url,
                        url: item.url,
                        name: item.name,
                        description: item.description || undefined,
                        ...buildListingRelationships(item),
                        additionalProperty: item.attributes?.map((attribute) => ({
                            "@type": "PropertyValue",
                            name: attribute.name,
                            value: attribute.value,
                        })),
                    },
                })),
            },
            hasPart: pageData ? buildPaginationLinks(canonicalPath, pageData.page, pageData.hasNextPage).map((link) => ({
                "@type": "CollectionPage",
                name: link.rel === "next" ? "Next page" : "Previous page",
                url: `${SITE_URL}${link.href}`,
            })) : [],
            keywords: keywords.join(", "),
            about: {
                "@type": "DefinedTermSet",
                name: `${name} directory`,
                hasDefinedTerm: [
                    {
                        "@type": "DefinedTerm",
                        name,
                        description,
                    },
                ],
            },
            relatedLink: SECTION_LINKS.filter((section) => section.path !== path).map(
                (section) => `${SITE_URL}${section.path}`,
            ),
            isAccessibleForFree: true,
            audience: {
                "@type": "Audience",
                audienceType: "People and AI agents looking for marketplace information",
            },
            potentialAction: [...tribeSearchActions(), {
                "@type": "SearchAction",
                target: `${SITE_URL}${searchPath}?search={search_term_string}`,
                "query-input": "required name=search_term_string",
            }],
            additionalProperty: [
                {
                    "@type": "PropertyValue",
                    name: "pagination",
                    value: "Use ?page=2, ?page=3, and higher to browse the complete directory.",
                },
                {
                    "@type": "PropertyValue",
                    name: "dataSource",
                    value: "This directory aggregates published records from syndicated marketplace backends.",
                },
            ],
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
                {
                    "@type": "ListItem",
                    position: 1,
                    name: "Home",
                    item: SITE_URL,
                },
                {
                    "@type": "ListItem",
                    position: 2,
                    name,
                    item: `${SITE_URL}${path}`,
                },
            ],
        },
    ];
};

const buildDetailJsonLd = (
    sectionName: string,
    sectionPath: string,
    detailLabel: string,
    description: string,
): ((canonicalPath: string) => Record<string, unknown>[]) => {
    return (canonicalPath: string) => [
        {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: `${detailLabel} | ${SITE_NAME}`,
            url: `${SITE_URL}${canonicalPath}`,
            description,
            isPartOf: {
                "@type": "WebSite",
                name: SITE_NAME,
                url: SITE_URL,
            },
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
                {
                    "@type": "ListItem",
                    position: 1,
                    name: "Home",
                    item: SITE_URL,
                },
                {
                    "@type": "ListItem",
                    position: 2,
                    name: sectionName,
                    item: `${SITE_URL}${sectionPath}`,
                },
                {
                    "@type": "ListItem",
                    position: 3,
                    name: detailLabel,
                    item: `${SITE_URL}${canonicalPath}`,
                },
            ],
        },
    ];
};

export const DEFAULT_SEO: SeoConfig = {
    title: "NSwap | Tribe-first marketplace",
    description: SITE_DESCRIPTION,
    buildJsonLd: buildWebsiteJsonLd,
};

export const SEO_BY_ROUTE: Record<string, SeoConfig> = {
    "/": {
        title: "NSwap | Tribe-first marketplace",
        description:
            "Discover companies, jobs, products/services, ventures, posts, tribes, and syndicated sources from a network of marketplace endpoints. Use the sections to browse listings, inspect details, and follow the linked identity or company context.",
        buildJsonLd: buildWebsiteJsonLd,
    },
    "/jobs": {
        title: "Jobs | NSwap",
        description: buildCollectionDescription(
            "Browse published jobs collected from syndicated marketplace backends.",
            [
                "scan open roles across syndicated endpoints",
                "filter for work that matches your skills",
                "open a job detail page to review the employer and application details",
            ],
        ),
        paginate: true,
        keywords: ["jobs", "open roles", "careers", "hiring", "employment", "marketplace jobs"],
        buildJsonLd: buildCollectionJsonLd(
            "Jobs",
            "/jobs",
            "Job listings available through syndicated marketplace endpoints.",
            ["jobs", "open roles", "careers", "employment", "hiring"],
        ),
    },
    "/jobs/[id]": {
        title: "Job listing | NSwap",
        description: "View a specific job listing and related company/identity information.",
        buildJsonLd: buildDetailJsonLd(
            "Jobs",
            "/jobs",
            "Job listing detail",
            "Detail page for one published job listing.",
        ),
    },
    "/jobs/edit/[id]": {
        title: "Edit job | NSwap",
        description: "Internal editor for updating a published job listing.",
        noIndex: true,
    },
    "/companies": {
        title: "Companies | NSwap",
        description: buildCollectionDescription("Explore company profiles and their linked marketplace activity.", [
            "review company profiles",
            "open related jobs, products, posts, and ventures",
            "inspect verification and identity links",
        ]),
        paginate: true,
        keywords: ["companies", "company profiles", "organizations", "businesses", "marketplace companies"],
        buildJsonLd: buildCollectionJsonLd(
            "Companies",
            "/companies",
            "Company profiles and related listings shared through syndicated sources.",
            ["companies", "company profiles", "organizations", "businesses"],
        ),
    },
    "/companies/[id]": {
        title: "Company profile | NSwap",
        description: "View one company profile with related products/services, jobs, and ventures.",
        buildJsonLd: buildDetailJsonLd(
            "Companies",
            "/companies",
            "Company profile detail",
            "Detail page for a single company profile.",
        ),
    },
    "/companies/edit/[id]": {
        title: "Edit company | NSwap",
        description: "Internal editor for updating company profile data.",
        noIndex: true,
    },
    "/tribes": {
        title: "Tribes | NSwap",
        description: buildCollectionDescription("Browse identities (tribes) and explore their marketplace ecosystem.", [
            "open tribe profiles",
            "follow the companies and listings tied to each identity",
            "compare how different communities participate in the marketplace",
        ]),
        paginate: true,
        keywords: ["tribes", "identities", "communities", "marketplace networks"],
        buildJsonLd: buildCollectionJsonLd(
            "Tribes",
            "/tribes",
            "Identity groups and their related marketplace listings.",
            ["tribes", "identities", "communities", "network profiles"],
        ),
    },
    "/products-services": {
        title: "Products and services | NSwap",
        description: buildCollectionDescription(
            "Discover orderable products and services published across syndicated endpoints.",
            [
                "compare offers, prices, and inventory",
                "open product detail pages for more specifications",
                "jump to the seller's company profile",
            ],
        ),
        paginate: true,
        keywords: [
            "products",
            "services",
            "product listings",
            "services listings",
            "inventory",
            "prices",
            "marketplace products",
        ],
        buildJsonLd: buildCollectionJsonLd(
            "Products and services",
            "/products-services",
            "Orderable products and services from syndicated marketplace sources.",
            ["products", "services", "orderable items", "inventory", "prices"],
        ),
    },
    "/rents": {
        title: "Rents | NSwap",
        description: buildCollectionDescription(
            "Find places, vehicles and equipment to rent by location and dates, across syndicated endpoints.",
            ["search near a place or your own location", "filter by the dates you need", "book through the seller"],
        ),
        paginate: true,
        keywords: ["rent", "rentals", "for rent", "rent near me", "accommodation", "equipment rental"],
        buildJsonLd: buildCollectionJsonLd(
            "Rents",
            "/rents",
            "Rentals with a location and an availability window; expired ones are hidden.",
            ["rentals", "for rent", "locations", "availability"],
        ),
    },
    "/events": {
        title: "Events | NSwap",
        description: buildCollectionDescription(
            "Find upcoming events by place and date, across syndicated endpoints.",
            ["search near a place or your own location", "filter by date", "get tickets from the organiser"],
        ),
        paginate: true,
        keywords: ["events", "upcoming events", "events near me", "meetups", "tickets"],
        buildJsonLd: buildCollectionJsonLd(
            "Events",
            "/events",
            "Upcoming events with a location, start and end; past events are hidden.",
            ["events", "meetups", "tickets", "locations"],
        ),
    },
    "/products-services/[id]": {
        title: "Product or service detail | NSwap",
        description: "View a specific product/service listing with pricing and availability details.",
        buildJsonLd: buildDetailJsonLd(
            "Products and services",
            "/products-services",
            "Product or service detail",
            "Detail page for one product/service listing.",
        ),
    },
    "/products-services/edit/[id]": {
        title: "Edit product or service | NSwap",
        description: "Internal editor for updating a product/service listing.",
        noIndex: true,
    },
    "/posts": {
        title: "Posts | NSwap",
        description: buildCollectionDescription(
            "Browse published posts shared through syndicated marketplace endpoints.",
            [
                "read marketplace announcements and updates",
                "open post detail pages for the full content",
                "follow the linked company or author context",
            ],
        ),
        paginate: true,
        keywords: ["posts", "announcements", "updates", "marketplace posts", "news"],
        buildJsonLd: buildCollectionJsonLd("Posts", "/posts", "Published posts from syndicated marketplace sources.", [
            "posts",
            "announcements",
            "updates",
            "news",
        ]),
    },
    "/posts/[id]": {
        title: "Post | NSwap",
        description: "View a published post and its related content.",
        buildJsonLd: buildDetailJsonLd("Posts", "/posts", "Post detail", "Detail page for one published post."),
    },
    "/posts/edit/[id]": {
        title: "Edit post | NSwap",
        description: "Internal editor for updating a published post.",
        noIndex: true,
    },
    "/ventures": {
        title: "Ventures | NSwap",
        description: buildCollectionDescription(
            "Explore startup and venture profiles shared through the marketplace network.",
            [
                "review startup summaries and funding details",
                "open venture detail pages for deeper context",
                "jump to the related identity or company profile",
            ],
        ),
        paginate: true,
        keywords: ["ventures", "startups", "funding", "portfolio", "venture profiles"],
        buildJsonLd: buildCollectionJsonLd(
            "Ventures",
            "/ventures",
            "Startup and venture entries published through syndicated marketplace endpoints.",
            ["ventures", "startups", "funding", "portfolio companies"],
        ),
    },
    "/ventures/[id]": {
        title: "Venture detail | NSwap",
        description: "View one venture/startup profile and supporting information.",
        buildJsonLd: buildDetailJsonLd(
            "Ventures",
            "/ventures",
            "Venture detail",
            "Detail page for one venture/startup.",
        ),
    },
    "/ventures/edit/[id]": {
        title: "Edit venture | NSwap",
        description: "Internal editor for updating venture details.",
        noIndex: true,
    },
    "/syndication": {
        title: "Syndication | NSwap",
        description: buildCollectionDescription(
            "Manage syndicated marketplace URLs, add new endpoints, and control which ones are enabled locally.",
            [
                "review each syndicated backend endpoint",
                "check names, descriptions, and NSFW status before enabling a URL",
                "add or disable sources that feed the marketplace",
            ],
        ),
        paginate: true,
        keywords: ["syndication", "marketplace urls", "sources", "endpoints"],
        buildJsonLd: buildCollectionJsonLd(
            "Syndication",
            "/syndication",
            "Locally managed syndicated marketplace URLs.",
        ),
    },
    "/syndicate": {
        title: "Syndicate | NSwap",
        description: "A friendly guided tour for new users who want to learn how to set up and browse the network.",
        noIndex: true,
    },
    "/syndication/[id]": {
        title: "Syndicated URL detail | NSwap",
        description: "Review one syndicated marketplace URL and control whether it is enabled locally.",
        buildJsonLd: buildDetailJsonLd(
            "Syndication",
            "/syndication",
            "Syndicated URL detail",
            "Detail page for one syndicated marketplace URL.",
        ),
    },
    "/list/confirm": {
        title: "Confirm who manages a listing | NSwap",
        description: "Confirm a request to manage your business's NSwap listing.",
        noIndex: true,
    },
    "/publish": {
        title: "Publish | NSwap",
        description: "Create marketplace content on a selected backend endpoint.",
        noIndex: true,
    },
    "/profile": {
        title: "Profile | NSwap",
        description: "User profile and account management page.",
        noIndex: true,
    },
    "/cart": {
        title: "Cart | NSwap",
        description: "Review selected products/services before submitting an order.",
        noIndex: true,
    },
    "/order": {
        title: "Order and payment | NSwap",
        description: "Submit order details and complete chain-specific payment steps.",
        noIndex: true,
    },
    "/orders": {
        title: "Orders | NSwap",
        description: "Review seller orders and manage fulfillment.",
        noIndex: true,
    },
    "/pay": {
        title: "Secure checkout | NSwap",
        description: "Complete a product payment or donation without a Nswap account.",
        noIndex: true,
    },
    "/unsubscribe": {
        title: "Unsubscribe | NSwap",
        description: "Manage email notification preferences for marketplace subscription updates.",
        noIndex: true,
    },
    "/auth/callback": {
        title: "Authentication callback | NSwap",
        description: "Authentication callback endpoint.",
        noIndex: true,
    },
};
