import * as React from "react";

import { CalendarOutlined, EnvironmentOutlined } from "@ant-design/icons";
import { Flex, Tag, Typography } from "antd";

import { LISTING_TYPE_LABELS } from "./constants";
import type { ListingSummaryData } from "./types";
import { formatListingSchedule, isTimeBoundListing } from "./utils";

type ListingSummaryProps = {
    listing: ListingSummaryData;
};

/** The place and dates of a rent or event; nothing for a plain product. */
export const ListingSummary: React.FunctionComponent<ListingSummaryProps> = (props) => {
    if (!isTimeBoundListing(props.listing.listingType)) {
        return null;
    }
    const schedule = formatListingSchedule(props.listing);

    return (
        <Flex vertical gap={4} className="Listing__summary">
            <Flex gap={6} wrap align="center">
                <Tag color={props.listing.isExpired ? "default" : "blue"} className="Listing__typeTag">
                    {LISTING_TYPE_LABELS[props.listing.listingType]}
                </Tag>
                {props.listing.isExpired && <Tag color="red">Ended</Tag>}
            </Flex>
            {props.listing.location && (
                <Typography.Text type="secondary" className="Listing__summaryLine">
                    <EnvironmentOutlined /> {props.listing.location}
                </Typography.Text>
            )}
            {schedule && (
                <Typography.Text type="secondary" className="Listing__summaryLine">
                    <CalendarOutlined /> {schedule}
                </Typography.Text>
            )}
        </Flex>
    );
};
