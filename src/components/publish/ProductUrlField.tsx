import * as React from "react";

import { Form, Input } from "antd";

import { Product_ListingType } from "../../generated/graphql";
import { TEXT_INPUT_MAX_LENGTH, buildMaxLengthRule } from "../form/constants";
import type { ListingFormValues } from "../listings/types";

/** The product's own page; for a rent, the external site where guests book it, since NSwap only lists rents. */
export const ProductUrlField: React.FunctionComponent = () => {
    const listingType = Form.useWatch<ListingFormValues["listingType"]>("listingType");
    const isRent = listingType === Product_ListingType.Rent;

    return (
        <Form.Item
            name="url"
            label={isRent ? "Booking link" : "Product URL"}
            extra={
                isRent
                    ? "Where guests book it, e.g. its Airbnb or Booking.com listing. NSwap shows the rent and sends guests there."
                    : undefined
            }
            rules={[
                buildMaxLengthRule(TEXT_INPUT_MAX_LENGTH),
                ...(isRent ? [{ type: "url" as const, message: "Paste the full link, starting with https://" }] : []),
            ]}
            className="Publish__productUrlField"
        >
            <Input placeholder={isRent ? "https://www.airbnb.com/rooms/…" : undefined} />
        </Form.Item>
    );
};
