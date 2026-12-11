import * as React from "react";

import { Form, Typography } from "antd";
import dayjs from "dayjs";

import { LISTING_DATE_TIME_FORMAT } from "./constants";
import type { CalendarImportValue } from "./types";

type CalendarImportStatusProps = {
    name: number;
};

/** When a synced calendar was last read, or why it could not be. */
export const CalendarImportStatus: React.FunctionComponent<CalendarImportStatusProps> = (props) => {
    // preserve: the sync fields have no inputs of their own, and only preserved values include them.
    const source = Form.useWatch<CalendarImportValue | undefined>(["calendarImports", props.name], { preserve: true });

    if (source?.lastError) {
        return <Typography.Text type="danger">{`Last sync failed: ${source.lastError}`}</Typography.Text>;
    }
    if (source?.lastSyncedAt) {
        return (
            <Typography.Text type="secondary">
                {`Last synced ${dayjs(source.lastSyncedAt).format(LISTING_DATE_TIME_FORMAT)}`}
            </Typography.Text>
        );
    }
    return source?.id ? <Typography.Text type="secondary">Syncing within a few minutes</Typography.Text> : null;
};
