import * as React from "react";

import { useSearchParams } from "react-router-dom";

import { PlusOutlined } from "@ant-design/icons";
import { Flex, Typography } from "antd";

import { routes } from "../../routes";
import { RouteButton } from "../RouteButton";

import { LISTING_PAGE_COPY } from "./constants";
import { ListingResults } from "./ListingResults";
import { ListingSearchBar } from "./ListingSearchBar";
import type { TimeBoundListingType } from "./types";
import { readListingSearch, writeListingSearch } from "./utils";

type ListingsPageProps = {
    listingType: TimeBoundListingType;
};

/** The Rents or Events page: its search lives in the URL, so a search can be shared or bookmarked. */
export const ListingsPage: React.FunctionComponent<ListingsPageProps> = (props) => {
    const [params, setParams] = useSearchParams();
    const search = readListingSearch(params);

    return (
        <Flex vertical gap={16} className="Listings">
            <Flex justify="space-between" align="center" wrap gap={12}>
                <Typography.Text type="secondary" className="Listings__intro">
                    {LISTING_PAGE_COPY[props.listingType].description}
                </Typography.Text>
                <RouteButton to={routes.publish.route} icon={<PlusOutlined />}>
                    {LISTING_PAGE_COPY[props.listingType].publishLabel}
                </RouteButton>
            </Flex>
            <ListingSearchBar
                copy={LISTING_PAGE_COPY[props.listingType]}
                search={search}
                onChange={(next) => setParams(writeListingSearch(next))}
            />
            <ListingResults listingType={props.listingType} search={search} />
        </Flex>
    );
};
