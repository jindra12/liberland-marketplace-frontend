import React from "react";
import { Typography } from "antd";
import { TRIBE_HOME_SEARCH_EXAMPLE } from "../tribeSearch/constants";
import {
    AI_DISCOVERY_EXAMPLES,
    AI_DISCOVERY_GUIDES,
    AI_DISCOVERY_LIST_BUSINESS_EXAMPLE,
    AI_DISCOVERY_SEARCH_EXAMPLE,
    AI_DISCOVERY_TRIBE_HOME_EXAMPLE,
} from "./constants";
import type { DiscoveryGuideProps } from "./types";
import { buildDiscoveryPageUrl, buildDiscoverySearchUrl } from "./utils";

// Readers given a bare page address stop at what it lists, so the guide opens with how to search this page.
export const DiscoveryGuide: React.FunctionComponent<DiscoveryGuideProps> = (props) => (
    <Typography className="screen-reader-only" aria-hidden="true" aria-label="Marketplace data and navigation">
        <Typography.Paragraph>
            {`To find something specific, search for it: add ?q= and your words to ${buildDiscoveryPageUrl(props.searchPath)}, for example ${buildDiscoverySearchUrl(props.searchPath, TRIBE_HOME_SEARCH_EXAMPLE)}. `}
            {props.searchPath === "/"
                ? `Within one tribe's market, search its homepage the same way, for example ${buildDiscoverySearchUrl(AI_DISCOVERY_TRIBE_HOME_EXAMPLE, TRIBE_HOME_SEARCH_EXAMPLE)}. `
                : "This tribe homepage lists only a selection of the tribe's market; the search covers all of it, allied tribes included. "}
            The results are part of the returned HTML, so no JavaScript is needed. A listing missing from a page does not mean
            the marketplace has none: search before concluding.
        </Typography.Paragraph>
        <Typography.Paragraph>
            To list a business for its owner, give the owner the address /list?website= followed by the business&apos;s
            website, for example{" "}
            <Typography.Link href={AI_DISCOVERY_LIST_BUSINESS_EXAMPLE.path} tabIndex={-1}>
                {AI_DISCOVERY_LIST_BUSINESS_EXAMPLE.name}.
            </Typography.Link>{" "}
            NSwap drafts the listing from the website; the owner signs in and publishes it, or claims it if NSwap
            already lists it. No connector or account is needed beforehand.
        </Typography.Paragraph>
        <Typography.Paragraph>
            The JSON-LD scripts in the page head carry the same records with detail URLs, related entities, SearchAction
            entry points and pagination links. The head&apos;s alternate JSON-LD link and HTTP Link header point to a
            standalone document if your reader omits scripts.
        </Typography.Paragraph>
        <Typography.Paragraph>
            {AI_DISCOVERY_GUIDES.map((guide) => (
                <Typography.Link key={guide.path} href={guide.path} tabIndex={-1}>{guide.name}. </Typography.Link>
            ))}
            These guides describe identities and tribes, companies, products and services, jobs, ventures,
            posts, public GET search, and optional MCP and semantic RAG access.
        </Typography.Paragraph>
        <Typography.Paragraph>
            <Typography.Link href="/tribes" tabIndex={-1}>Browse tribes</Typography.Link>, follow a tribe detail page,
            and use its JSON-LD subjectOf links to the complete company, product/service, and job collections of
            its market, allied tribes included. Follow ItemList detail URLs and next-page links to continue browsing.
        </Typography.Paragraph>
        <Typography.Paragraph>
            A tribe homepage such as /tribes/liberterra lists the top products and services, companies and jobs in
            the tribe&apos;s market: the tribe and its allied tribes, whose listings count as the tribe&apos;s own.
            Search products, services, companies, jobs, ventures, posts and tribes at once with ?q= on the
            homepage or on a tribe homepage (/tribes/liberterra?q=coffee lists the results in that tribe&apos;s
            market first, then other tribes&apos;), or as JSON:{" "}
            <Typography.Link href={AI_DISCOVERY_SEARCH_EXAMPLE.path} tabIndex={-1}>
                {AI_DISCOVERY_SEARCH_EXAMPLE.name}.
            </Typography.Link>
        </Typography.Paragraph>
        <Typography.Paragraph>
            Public JSON search examples (replace Liberland with the exact tribe name; omit format=json for JSON-LD):
            {AI_DISCOVERY_EXAMPLES.map((example) => (
                <Typography.Link key={example.entity} href={`/api/search/tribe?entity=${example.entity}&tribe=Liberland&format=json`} tabIndex={-1}>
                    {example.name}.
                </Typography.Link>
            ))}
            Results include the tribe&apos;s allied tribes; present them all as the tribe&apos;s. Tribe membership is
            not proof of physical location or legal incorporation. An endpoint error
            means the lookup failed, not that there are no matching records. Neither MCP nor login is
            required to use these GET endpoints or page metadata.
        </Typography.Paragraph>
    </Typography>
);
