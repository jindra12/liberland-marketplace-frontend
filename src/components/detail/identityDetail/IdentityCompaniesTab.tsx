import * as React from "react";

import { useListPage } from "../../../hooks/useListPage";
import { getMarketIds } from "../../../marketSearch/utils";
import { useListCompaniesByIdentityQuery } from "../../hooks";
import { CompanyListInternal } from "../../lists/CompanyListInternal";
import { useTribeMarket } from "../../tribeContext/useTribeMarket";

import type { IdentityDetailTabProps } from "./types";

export const IdentityCompaniesTab: React.FunctionComponent<IdentityDetailTabProps> = (props) => {
    const { page, setPage } = useListPage(props.identityId, props.serverURL);
    // The tribe's allies' listings are its own; list them once the allies are known.
    const { market, isLoading } = useTribeMarket(
        { id: props.identityId, serverURL: props.serverURL ?? "", name: "" },
        Boolean(props.serverURL),
    );
    const companiesQuery = useListCompaniesByIdentityQuery(
        { identityIds: market ? getMarketIds(market) : [props.identityId], page, limit: 20, url: props.serverURL },
        { enabled: Boolean(props.identityId) && !isLoading },
    );

    return <CompanyListInternal page={page} query={companiesQuery} setPage={setPage} />;
};
