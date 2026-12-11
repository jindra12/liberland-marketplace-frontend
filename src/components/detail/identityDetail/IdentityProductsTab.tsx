import * as React from "react";

import { useListPage } from "../../../hooks/useListPage";
import { getMarketIds } from "../../../marketSearch/utils";
import { useListProductsByIdentityQuery } from "../../hooks";
import { activeListingWhere, currentMinute } from "../../listings/utils";
import { ProductServiceListInternal } from "../../lists/ProductServiceListInternal";
import { useTribeMarket } from "../../tribeContext/useTribeMarket";

import type { IdentityDetailTabProps } from "./types";

export const IdentityProductsTab: React.FunctionComponent<IdentityDetailTabProps> = (props) => {
    const { page, setPage } = useListPage(props.identityId, props.serverURL);
    // The tribe's allies' listings are its own; list them once the allies are known.
    const { market, isLoading } = useTribeMarket(
        { id: props.identityId, serverURL: props.serverURL ?? "", name: "" },
        Boolean(props.serverURL),
    );
    const productsQuery = useListProductsByIdentityQuery(
        {
            identityIds: market ? getMarketIds(market) : [props.identityId],
            page,
            limit: 20,
            url: props.serverURL,
            where: activeListingWhere(currentMinute()),
        },
        { enabled: Boolean(props.identityId) && !isLoading },
    );

    return (
        <ProductServiceListInternal source="query" page={page} query={productsQuery} setPage={setPage} />
    );
};
