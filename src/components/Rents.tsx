import * as React from "react";

import { Product_ListingType } from "../generated/graphql";

import { ListingsPage } from "./listings/ListingsPage";

const Rents: React.FunctionComponent = () => {
    return <ListingsPage listingType={Product_ListingType.Rent} />;
};

export default Rents;
