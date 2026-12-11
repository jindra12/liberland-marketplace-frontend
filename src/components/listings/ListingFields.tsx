import * as React from "react";

import { Form, Radio, Select } from "antd";

import { Product_ListingType } from "../../generated/graphql";

import { CalendarImportFields } from "./CalendarImportFields";
import { LISTING_TYPE_OPTIONS, RENT_PERIOD_OPTIONS } from "./constants";
import { EventScheduleFields } from "./EventScheduleFields";
import { ListingPlaceField } from "./ListingPlaceField";
import { RentAvailabilityFields } from "./RentAvailabilityFields";
import type { ListingFormValues } from "./types";
import { isTimeBoundListing } from "./utils";

/** Makes a product a rent or an event: where it is, and when it can be booked or takes place. */
export const ListingFields: React.FunctionComponent = () => {
    const listingType = Form.useWatch<ListingFormValues["listingType"]>("listingType");

    return (
        <>
            <Form.Item
                name="listingType"
                label="Listing type"
                extra="Rents and events have a place and dates, and are hidden once they end."
                className="Publish__listingTypeField"
            >
                <Radio.Group options={LISTING_TYPE_OPTIONS} optionType="button" buttonStyle="solid" />
            </Form.Item>
            {isTimeBoundListing(listingType) && <ListingPlaceField />}
            {listingType === Product_ListingType.Event && <EventScheduleFields />}
            {listingType === Product_ListingType.Rent && (
                <>
                    <Form.Item
                        name="rentPeriod"
                        label="Price per"
                        rules={[{ required: true, message: "Choose what the price covers" }]}
                        className="Publish__listingRentPeriodField"
                    >
                        <Select options={RENT_PERIOD_OPTIONS} placeholder="Night, day, week…" />
                    </Form.Item>
                    <RentAvailabilityFields />
                    <CalendarImportFields />
                </>
            )}
        </>
    );
};
