import React from "react";
import { List, Space, Typography } from "antd";
import { toWebHref } from "../utils/links/utils";
import type { PublicPageItem } from "./types";
import { isWebsiteUrl } from "./utils";

type PublicContentItemProps = {
    item: PublicPageItem;
};

export const PublicContentItem: React.FunctionComponent<PublicContentItemProps> = (props) => {
    const item = props.item;
    return (
        <List.Item>
            <Space direction="vertical">
                <Typography.Link href={item.url}>{item.name}</Typography.Link>
                <Typography.Paragraph>{item.description}</Typography.Paragraph>
                {item.market && (
                    <Typography.Paragraph>
                        {`In ${item.market.name}'s market, via `}
                        <Typography.Link href={item.market.via.url}>{item.market.via.name}</Typography.Link>
                    </Typography.Paragraph>
                )}
                {item.affiliation && !item.market && (
                    <Typography.Paragraph>
                        Tribe affiliation:{" "}
                        <Typography.Link href={item.affiliation.url}>
                            {item.affiliation.name}
                        </Typography.Link>
                    </Typography.Paragraph>
                )}
                {item.website && isWebsiteUrl(item.website) && (
                    <Typography.Link href={item.website}>Official website</Typography.Link>
                )}
                {item.services?.map((service) => (
                    <Typography.Paragraph key={service.url}>
                        <Typography.Link href={toWebHref(service.url)}>{service.name}</Typography.Link>:{" "}
                        {service.description}
                    </Typography.Paragraph>
                ))}
            </Space>
        </List.Item>
    );
};
