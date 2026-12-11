import * as React from "react";

import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Flex, Form, Input } from "antd";

import { CalendarImportStatus } from "./CalendarImportStatus";
import { MAX_CALENDAR_IMPORTS } from "./constants";

/** Calendar links from Airbnb, Booking.com or Vrbo, so the nights booked there show as taken here. */
export const CalendarImportFields: React.FunctionComponent = () => (
    <Form.Item
        label="Synced calendars"
        extra="Paste each site's calendar export link (it usually ends in .ics). Nights booked there show as taken here, checked every three hours. Only you can see these links."
        className="Publish__listingCalendarsField"
    >
        <Form.List name="calendarImports">
            {(fields, operations) => (
                <Flex vertical gap={8}>
                    {fields.map((field) => (
                        <Flex key={field.key} vertical gap={2}>
                            <Flex gap={8} align="start">
                                <Form.Item name={[field.name, "id"]} hidden>
                                    <Input />
                                </Form.Item>
                                <Form.Item name={[field.name, "label"]} className="Listing__calendarLabel">
                                    <Input placeholder="Airbnb" maxLength={60} />
                                </Form.Item>
                                <Form.Item
                                    name={[field.name, "url"]}
                                    rules={[
                                        { required: true, message: "Paste the calendar link" },
                                        { type: "url", message: "Paste the full https link" },
                                        { pattern: /^https:\/\//, message: "Use the https link" },
                                    ]}
                                    className="Listing__calendarUrl"
                                >
                                    <Input placeholder="https://www.airbnb.com/calendar/ical/….ics" />
                                </Form.Item>
                                <Button
                                    icon={<DeleteOutlined />}
                                    aria-label="Remove calendar"
                                    onClick={() => operations.remove(field.name)}
                                />
                            </Flex>
                            <CalendarImportStatus name={field.name} />
                        </Flex>
                    ))}
                    {fields.length < MAX_CALENDAR_IMPORTS && (
                        <Button
                            icon={<PlusOutlined />}
                            onClick={() => operations.add({ label: "", url: "" })}
                            className="Listing__addRow"
                        >
                            Add a calendar to sync
                        </Button>
                    )}
                </Flex>
            )}
        </Form.List>
    </Form.Item>
);
