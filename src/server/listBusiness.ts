import type { GetServerSideProps } from "next";

import type { PublicPageItem } from "../aiDiscovery/types";
import {
    LIST_BUSINESS_ASSISTANT_NOTE,
    LIST_BUSINESS_DESCRIPTION,
    LIST_BUSINESS_PATH,
    LIST_BUSINESS_TITLE,
    LIST_PARAMS,
} from "../components/listBusiness/constants";
import type { ListParams } from "../components/listBusiness/types";
import { buildListPath } from "../components/listBusiness/utils";
import { SITE_URL } from "../siteUrl";

import { jsonLdPageResponse } from "./jsonLd/utils";
import type { CollectionPageProps } from "./types";

const readQueryParams = (query: Record<string, string | string[] | undefined>): ListParams =>
    LIST_PARAMS.reduce<ListParams>((params, name) => {
        const value = query[name];
        const first = Array.isArray(value) ? value[0] : value;
        return first ? { ...params, [name]: first } : params;
    }, {});

const toDraftItem = (params: ListParams): PublicPageItem[] =>
    params.website
        ? [
              {
                  name: params.name ? `${params.name} (${params.website})` : params.website,
                  description: `Listing draft for ${params.website}${params.description ? `: ${params.description}` : ""}. The owner opens this page, checks the details NSwap reads from the website, signs in and presses Publish.`,
                  url: `${SITE_URL}${buildListPath(params)}`,
                  website: params.website,
              },
          ]
        : [];

/** The page as text, JSON-LD and markdown, so an assistant that opens the link knows what the owner will see. */
export const buildListBusinessMetadata = (params: ListParams): CollectionPageProps => {
    const description = `${LIST_BUSINESS_DESCRIPTION} ${LIST_BUSINESS_ASSISTANT_NOTE}`;
    return {
        title: params.website ? `List ${params.website} on NSwap` : `${LIST_BUSINESS_TITLE} | NSwap`,
        description,
        canonicalPath: LIST_BUSINESS_PATH,
        jsonLd: [
            {
                "@type": "WebPage",
                name: LIST_BUSINESS_TITLE,
                description,
                url: `${SITE_URL}${LIST_BUSINESS_PATH}`,
                potentialAction: {
                    "@type": "CreateAction",
                    name: "List a business on NSwap from its website",
                    target: {
                        "@type": "EntryPoint",
                        urlTemplate: `${SITE_URL}${LIST_BUSINESS_PATH}?website={website}`,
                        actionPlatform: "https://schema.org/DesktopWebPlatform",
                    },
                },
            },
        ],
        extraMetaTags: [],
        extraLinks: [],
        content: {
            title: LIST_BUSINESS_TITLE,
            description,
            items: toDraftItem(params),
            links: [
                { name: "Example: list www.example.com", url: `${SITE_URL}${buildListPath({ website: "www.example.com" })}` },
                { name: "Guide for AI assistants", url: `${SITE_URL}/llms.txt` },
            ],
        },
    };
};

export const getListBusinessPageProps: GetServerSideProps<CollectionPageProps> = async (context) =>
    jsonLdPageResponse(
        buildListBusinessMetadata(readQueryParams(context.query)),
        context.query,
        context.res,
        context.req.headers.accept,
    );
