import * as React from "react";

import { useListPage } from "../../hooks/useListPage";
import { useListProductsQuery } from "../hooks";
import { ProductServiceListInternal } from "../lists/ProductServiceListInternal";

import { LISTING_PAGE_COPY } from "./constants";
import type { ListingSearch, TimeBoundListingType } from "./types";
import { buildListingWhere, currentMinute } from "./utils";

type ListingResultsProps = {
    listingType: TimeBoundListingType;
    search: ListingSearch;
};

/** Rents or events that have not ended and match the search, across every enabled marketplace. */
export const ListingResults: React.FunctionComponent<ListingResultsProps> = (props) => {
    const { page, setPage } = useListPage(JSON.stringify([props.listingType, props.search]));
    const query = useListProductsQuery({
        limit: 20,
        page,
        where: buildListingWhere(props.listingType, props.search, currentMinute()),
    });

    return (
        <ProductServiceListInternal
            source="query"
            page={page}
            query={query}
            setPage={setPage}
            title={LISTING_PAGE_COPY[props.listingType].title}
            emptyText={LISTING_PAGE_COPY[props.listingType].emptyText}
        />
    );
};
