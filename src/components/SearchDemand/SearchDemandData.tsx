import * as React from "react";

import { useQuery } from "@tanstack/react-query";

import { Alert, Skeleton } from "antd";

import { SearchDemandReport } from "./SearchDemandReport";
import type { SearchDemandDaysProps } from "./types";
import { fetchSearchDemand } from "./utils";

export const SearchDemandData: React.FunctionComponent<SearchDemandDaysProps> = (props) => {
    const query = useQuery({
        queryKey: ["search-demand", props.days],
        queryFn: () => fetchSearchDemand(props.days),
    });
    if (query.isPending) {
        return <Skeleton active />;
    }
    if (query.error) {
        return <Alert type="error" message={query.error.message} />;
    }
    return <SearchDemandReport report={query.data} />;
};
