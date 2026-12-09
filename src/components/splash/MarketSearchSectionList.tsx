import * as React from "react";

import { Alert, Button, Typography } from "antd";

import type { MarketSearchSection } from "./types";

type MarketSearchSectionListProps = {
    sections: MarketSearchSection[];
    sectionPrefix: string;
};

export const MarketSearchSectionList: React.FunctionComponent<MarketSearchSectionListProps> = (props) => (
    <>
        {props.sections.map((section) => (
            <section
                key={section.key}
                className="MarketSearch__section"
                data-section={`${props.sectionPrefix}-${section.key}`}
            >
                <Typography.Title level={3} className="MarketSearch__sectionTitle">
                    {section.title}
                </Typography.Title>
                {section.error ? (
                    <Alert
                        showIcon
                        type="error"
                        message={`Could not search ${section.title.toLowerCase()}.`}
                        action={<Button onClick={section.refetch}>Retry</Button>}
                    />
                ) : (
                    section.body
                )}
            </section>
        ))}
    </>
);
