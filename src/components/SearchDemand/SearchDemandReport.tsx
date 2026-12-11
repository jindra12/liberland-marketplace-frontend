import * as React from "react";

import { Flex, Statistic, Tabs, Typography } from "antd";

import { SearchDemandTable } from "./SearchDemandTable";
import type { SearchDemandReportProps } from "./types";
import { buildSearchDemandApiUrl } from "./utils";

export const SearchDemandReport: React.FunctionComponent<SearchDemandReportProps> = (props) => (
    <Flex vertical gap="middle">
        <Flex wrap gap="large">
            <Statistic title="Searches" value={props.report.overview.searches} />
            <Statistic title="People and agents searching" value={props.report.overview.searchers} />
            <Statistic title="Searches that found nothing" value={props.report.overview.noResultSearches} />
            <Statistic title="Still unmatched" value={props.report.unmatched.length} />
        </Flex>
        <Tabs
            items={[
                {
                    key: "unmatched",
                    label: `Unmatched (${props.report.unmatched.length})`,
                    children: (
                        <SearchDemandTable
                            terms={props.report.unmatched}
                            emptyText="Every search in this period finds something now."
                        />
                    ),
                },
                {
                    key: "searches",
                    label: `Most searched (${props.report.searches.length})`,
                    children: (
                        <SearchDemandTable terms={props.report.searches} emptyText="No searches in this period yet." />
                    ),
                },
            ]}
        />
        <Typography.Paragraph type="secondary">
            {`Unmatched searches find no listing on NSwap today. Searches with no words, or that look like contact details, links or identifiers, are left out${props.report.hiddenSearches > 0 ? ` (${props.report.hiddenSearches} this period)` : ""}. Updated every five minutes; this view is from ${new Date(props.report.generatedAt).toUTCString()}. `}
            <Typography.Link href={buildSearchDemandApiUrl(props.report.days)}>Data as JSON</Typography.Link>
        </Typography.Paragraph>
    </Flex>
);
