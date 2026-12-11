import * as React from "react";

import { useSearchParams } from "react-router-dom";

import { Flex, Segmented, Typography } from "antd";

import { SEARCH_DEMAND_DAY_OPTIONS, SEARCH_DEMAND_DESCRIPTION, SEARCH_DEMAND_TITLE } from "./constants";
import { SearchDemandData } from "./SearchDemandData";
import { parseSearchDemandDays } from "./utils";

const SearchDemand: React.FunctionComponent = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const days = parseSearchDemandDays(searchParams.get("days"));
    return (
        <Flex vertical gap="middle">
            <Typography.Title level={1}>{SEARCH_DEMAND_TITLE}</Typography.Title>
            <Typography.Paragraph>{SEARCH_DEMAND_DESCRIPTION}</Typography.Paragraph>
            <Segmented
                options={SEARCH_DEMAND_DAY_OPTIONS.map((option) => ({ label: `Last ${option} days`, value: option }))}
                value={days}
                onChange={(value) => setSearchParams({ days: String(value) })}
            />
            <SearchDemandData days={days} />
        </Flex>
    );
};

export default SearchDemand;
