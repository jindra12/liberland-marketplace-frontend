import * as React from "react";

import { Table, Tag, Typography } from "antd";
import type { TableColumnsType } from "antd";

import type { SearchDemandTableProps, SearchDemandTerm } from "./types";
import { buildTermSearchLink, formatCount, formatSearchSources } from "./utils";

const SEARCH_DEMAND_COLUMNS: TableColumnsType<SearchDemandTerm> = [
    {
        title: "Search",
        dataIndex: "term",
        // A full page load: the search page then knows it was opened from here and does not count it as demand.
        render: (term: string) => <Typography.Link href={buildTermSearchLink(term)}>{term}</Typography.Link>,
    },
    { title: "Searchers", dataIndex: "searchers", align: "right" },
    { title: "Searches", dataIndex: "searches", align: "right" },
    { title: "Found nothing", dataIndex: "noResultSearches", align: "right" },
    {
        title: "Finds now",
        dataIndex: "matchesNow",
        render: (matchesNow: number) =>
            matchesNow === 0 ? <Tag color="red">Nothing</Tag> : <Tag color="green">{formatCount(matchesNow, "listing", "listings")}</Tag>,
    },
    { title: "Last searched", dataIndex: "lastSearchedOn" },
    { title: "From", dataIndex: "sources", render: (sources: string[]) => formatSearchSources(sources) },
];

export const SearchDemandTable: React.FunctionComponent<SearchDemandTableProps> = (props) => (
    <Table
        rowKey="term"
        size="small"
        columns={SEARCH_DEMAND_COLUMNS}
        dataSource={props.terms}
        pagination={false}
        scroll={{ x: true }}
        locale={{ emptyText: props.emptyText }}
    />
);
