import * as React from "react";

import { Checkbox, DatePicker, Form, Input, Radio } from "antd";

import { Product_Recurrence } from "../../generated/graphql";

import { LISTING_DATE_FORMAT, LISTING_PICKER_FORMAT, LISTING_TIME_FORMAT, RECURRENCE_OPTIONS, WEEKDAY_OPTIONS } from "./constants";
import type { ListingFormValues } from "./types";
import { browserTimeZone, validateEventSchedule } from "./utils";

/** When an event takes place: once, or every week on chosen days, optionally until a last day. */
export const EventScheduleFields: React.FunctionComponent = () => {
    const recurrence = Form.useWatch<ListingFormValues["recurrence"]>("recurrence");
    const timeZone = Form.useWatch<ListingFormValues["timeZone"]>("timeZone");
    const weekly = recurrence === Product_Recurrence.Weekly;

    return (
        <>
            <Form.Item name="recurrence" label="Happens" className="Publish__listingRecurrenceField">
                <Radio.Group options={RECURRENCE_OPTIONS} optionType="button" />
            </Form.Item>
            <Form.Item
                name="schedule"
                label={weekly ? "First session starts and ends" : "Starts and ends"}
                required
                dependencies={["recurrence"]}
                rules={[{ validator: (_, value: ListingFormValues["schedule"]) => validateEventSchedule(recurrence, value) }]}
                extra={`Times are in ${timeZone || browserTimeZone()}.${weekly ? " Each session runs at these times." : ""}`}
                className="Publish__listingScheduleField"
            >
                <DatePicker.RangePicker
                    showTime={{ format: LISTING_TIME_FORMAT }}
                    format={LISTING_PICKER_FORMAT}
                    className="Publish__fullWidth"
                />
            </Form.Item>
            <Form.Item name="timeZone" hidden>
                <Input />
            </Form.Item>
            {weekly && (
                <>
                    <Form.Item
                        name="repeatDays"
                        label="Every"
                        extra="Leave empty to repeat on the first session's weekday."
                        className="Publish__listingRepeatDaysField"
                    >
                        <Checkbox.Group options={WEEKDAY_OPTIONS} />
                    </Form.Item>
                    <Form.Item
                        name="repeatUntil"
                        label="Last day"
                        extra="Leave empty to repeat until you remove it."
                        className="Publish__listingRepeatUntilField"
                    >
                        <DatePicker format={LISTING_DATE_FORMAT} className="Publish__fullWidth" />
                    </Form.Item>
                </>
            )}
        </>
    );
};
