import * as React from "react";

import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, DatePicker, Flex, Form, Typography } from "antd";

import { LISTING_DATE_FORMAT } from "./constants";
import type { DayRange } from "./types";
import { validateAvailabilityWindow } from "./utils";

/** When a rent can be booked: one or more windows, the last of which may run on for good. */
export const RentAvailabilityFields: React.FunctionComponent = () => (
    <Form.Item
        label="Available"
        extra="Add the stretches it can be booked, e.g. 2 – 14 Jan, then from 20 Jan with no end. No windows: always available."
        className="Publish__listingAvailabilityField"
    >
        <Form.List name="availability">
            {(fields, operations) => (
                <Flex vertical gap={8}>
                    {fields.length === 0 && <Typography.Text type="secondary">Always available</Typography.Text>}
                    {fields.map((field) => (
                        <Flex key={field.key} gap={8} align="start">
                            <Form.Item
                                name={[field.name, "dates"]}
                                rules={[
                                    { validator: (_, value: DayRange | null) => validateAvailabilityWindow(value) },
                                ]}
                                className="Listing__availabilityWindow"
                            >
                                <DatePicker.RangePicker
                                    format={LISTING_DATE_FORMAT}
                                    allowEmpty={[false, true]}
                                    placeholder={["From", "Check-out (empty: no end)"]}
                                    className="Publish__fullWidth"
                                />
                            </Form.Item>
                            <Button
                                icon={<DeleteOutlined />}
                                aria-label="Remove window"
                                onClick={() => operations.remove(field.name)}
                            />
                        </Flex>
                    ))}
                    <Button icon={<PlusOutlined />} onClick={() => operations.add({ dates: null })} className="Listing__addRow">
                        Add availability window
                    </Button>
                </Flex>
            )}
        </Form.List>
    </Form.Item>
);
