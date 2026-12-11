import * as React from "react";

import { Checkbox, Form } from "antd";

import { Product_ListingType } from "../../generated/graphql";
import type { ListingFormValues } from "../listings/types";

/** Direct purchase on NSwap; rents never offer it, as they are booked on the site their link points to. */
export const ProductOrderableField: React.FunctionComponent = () => {
    const listingType = Form.useWatch<ListingFormValues["listingType"]>("listingType");

    return (
        <Form.Item
            name="orderable"
            valuePropName="checked"
            hidden={listingType === Product_ListingType.Rent}
            extra="Allow customers to buy this product directly on Nswap. A payout wallet must be set on the product or its company."
            className="Publish__productOrderableField"
        >
            <Checkbox>Allow purchases on Nswap</Checkbox>
        </Form.Item>
    );
};
