import * as React from "react";

import { useListPage } from "../../../hooks/useListPage";
import { getMarketIds } from "../../../marketSearch/utils";
import { useListJobsByIdentityQuery } from "../../hooks";
import { JobListInternal } from "../../lists/JobListInternal";
import { useTribeMarket } from "../../tribeContext/useTribeMarket";

import type { IdentityDetailTabProps } from "./types";

export const IdentityJobsTab: React.FunctionComponent<IdentityDetailTabProps> = (props) => {
    const { page, setPage } = useListPage(props.identityId, props.serverURL);
    // The tribe's allies' listings are its own; list them once the allies are known.
    const { market, isLoading } = useTribeMarket(
        { id: props.identityId, serverURL: props.serverURL ?? "", name: "" },
        Boolean(props.serverURL),
    );
    const jobsQuery = useListJobsByIdentityQuery(
        { identityIds: market ? getMarketIds(market) : [props.identityId], page, limit: 20, url: props.serverURL },
        { enabled: Boolean(props.identityId) && !isLoading },
    );

    return <JobListInternal page={page} query={jobsQuery} setPage={setPage} />;
};
