export type PublicPageItem = {
    name: string;
    description: string;
    url: string;
    affiliation?: { name: string; url: string };
    website?: string;
    services?: Array<{ name: string; description: string; url: string }>;
};

export type PublicPageContent = {
    title: string;
    description: string;
    items: PublicPageItem[];
    /** Grouped listings shown after `items`, e.g. search results per category. */
    sections?: Array<{ title: string; items: PublicPageItem[] }>;
    links: Array<{ name: string; url: string }>;
};
