import * as React from "react";

import { useListPage } from "../../hooks/useListPage";
import { useListProductsQuery } from "../hooks";
import { activeListingWhere, currentMinute } from "../listings/utils";
import { CollectionListSkeleton } from "../LoadingSkeleton/CollectionListSkeleton";
import { useListTribe } from "../tribeContext/useListTribe";

import { ProductServiceListInternal } from "./ProductServiceListInternal";
import { TribeFirstProductList } from "./TribeFirstLists";

const AllProductsServicesList: React.FunctionComponent = () => {
    const { page, setPage } = useListPage();
    const query = useListProductsQuery({
        limit: 20,
        page,
        where: activeListingWhere(currentMinute()),
    });

    return <ProductServiceListInternal source="query" page={page} query={query} setPage={setPage} />;
};

/** Inside a tribe (`?tribe=`), the tribe's own items come first and the other tribes' follow. */
export const ProductsServicesList: React.FunctionComponent = (props) => {
    const { tribe, isResolving } = useListTribe();

    if (isResolving) {
        return <CollectionListSkeleton />;
    }

    return tribe ? <TribeFirstProductList tribe={tribe} /> : <AllProductsServicesList {...props} />;
};
