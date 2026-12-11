import * as React from "react";

import { Col, Form, Input, InputNumber, Row } from "antd";

import { buildMaxLengthRule } from "../form/constants";

import { GEOAPIFY_API_KEY, LISTING_LOCATION_MAX_LENGTH } from "./constants";
import { PlaceAutocomplete } from "./PlaceAutocomplete";
import type { ListingFormValues, PlaceSelection } from "./types";

/** Where a rent or event is: a place name for people, and a map position for distance searches. */
export const ListingPlaceField: React.FunctionComponent = () => {
    const form = Form.useFormInstance<ListingFormValues>();
    const location = Form.useWatch("location", form);
    const selectPlace = (place: PlaceSelection) => {
        form.setFieldsValue({ location: place.name, latitude: place.latitude, longitude: place.longitude });
    };

    return (
        <>
            {GEOAPIFY_API_KEY && (
                <Form.Item label="Find the place" extra="Pick a suggestion to fill in the location and its map position.">
                    <PlaceAutocomplete placeholder="Search an address or place" value={location ?? ""} onSelect={selectPlace} />
                </Form.Item>
            )}
            <Form.Item
                name="location"
                label="Location"
                rules={[
                    { required: true, message: "Enter where it is" },
                    buildMaxLengthRule(LISTING_LOCATION_MAX_LENGTH),
                ]}
                className="Publish__listingLocationField"
            >
                <Input placeholder="Address or place name" />
            </Form.Item>
            <Row gutter={12}>
                <Col xs={12}>
                    <Form.Item
                        name="latitude"
                        label="Latitude"
                        dependencies={["longitude"]}
                        rules={[
                            ({ getFieldValue }) => ({
                                validator: (_, value?: number | null) =>
                                    typeof value !== "number" && typeof getFieldValue("longitude") === "number"
                                        ? Promise.reject(new Error("Enter both coordinates, or neither"))
                                        : Promise.resolve(),
                            }),
                        ]}
                        extra="Needed to show up in searches by distance."
                        className="Publish__listingLatitudeField"
                    >
                        <InputNumber min={-90} max={90} step={0.0001} className="Publish__fullWidth" />
                    </Form.Item>
                </Col>
                <Col xs={12}>
                    <Form.Item
                        name="longitude"
                        label="Longitude"
                        dependencies={["latitude"]}
                        rules={[
                            ({ getFieldValue }) => ({
                                validator: (_, value?: number | null) =>
                                    typeof value !== "number" && typeof getFieldValue("latitude") === "number"
                                        ? Promise.reject(new Error("Enter both coordinates, or neither"))
                                        : Promise.resolve(),
                            }),
                        ]}
                        className="Publish__listingLongitudeField"
                    >
                        <InputNumber min={-180} max={180} step={0.0001} className="Publish__fullWidth" />
                    </Form.Item>
                </Col>
            </Row>
        </>
    );
};
