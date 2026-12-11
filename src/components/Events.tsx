import * as React from "react";

import { Product_ListingType } from "../generated/graphql";

import { ListingsPage } from "./listings/ListingsPage";

const Events: React.FunctionComponent = () => {
    return <ListingsPage listingType={Product_ListingType.Event} />;
};

export default Events;
