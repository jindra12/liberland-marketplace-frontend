import React from "react";
import { Alert, Typography, List, Space } from "antd";
import { useIsClient } from "usehooks-ts";
import { PublicContentItem } from "./PublicContentItem";
import type { PublicPageContent } from "./types";
import { describeContentSource, readablePageUrl } from "./utils";

type PublicContentProps = {
    content: PublicPageContent;
    readableOnly?: boolean;
};

// Real, visible HTML until hydration replaces it with the interactive marketplace.
// format=html retains this lightweight view, including in JavaScript browsers.
export const PublicContent: React.FunctionComponent<PublicContentProps> = (props) => {
    const isClient = useIsClient();
    if (isClient && !props.readableOnly) {
        return null;
    }
    return (
        <Typography className="public-marketplace-content" aria-label="Marketplace listings">
            <Typography.Title level={1}>{props.content.title}</Typography.Title>
            {props.content.sourceHost && <Alert showIcon message={describeContentSource(props.content.sourceHost)} />}
            <Typography.Paragraph>{props.content.description}</Typography.Paragraph>
            {(!props.content.sections?.length || props.content.items.length > 0) && (
                <List
                    dataSource={props.content.items}
                    locale={{ emptyText: "No records displayed. See the lookup description above." }}
                    renderItem={(item) => <PublicContentItem item={item} />}
                />
            )}
            {props.content.sections?.map((section) => (
                <section key={section.title}>
                    <Typography.Title level={2}>{section.title}</Typography.Title>
                    <List dataSource={section.items} renderItem={(item) => <PublicContentItem item={item} />} />
                </section>
            ))}
            <Space wrap>
                {props.content.links.map((link) => (
                    <Typography.Link key={link.url} href={readablePageUrl(link.url, props.readableOnly)}>
                        {link.name}
                    </Typography.Link>
                ))}
            </Space>
            <Typography.Paragraph>
                <Typography.Link href="/llms.txt">Search and navigation guide</Typography.Link>
            </Typography.Paragraph>
        </Typography>
    );
};
