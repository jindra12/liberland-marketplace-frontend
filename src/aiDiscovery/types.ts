export type PublicPageItem = {
    name: string;
    description: string;
    url: string;
    affiliation?: { name: string; url: string };
    /** A listing that belongs to a tribe's market through one of the tribe's allies. */
    market?: { name: string; via: { name: string; url: string } };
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
    /** The host that published the content, when it is not the default backend. */
    sourceHost?: string;
};

export type DiscoveryGuideProps = {
    /** Where this page's search lives: a tribe homepage's own path, otherwise "/". */
    searchPath: string;
};
