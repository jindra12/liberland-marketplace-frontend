import * as React from "react";

import { Divider, Flex, Tabs } from "antd";

import { DetailPageTracker } from "../analytics/DetailPageTracker";
import { ShareMenu } from "../share/ShareMenu";
import { AnimatedIn } from "../shared/AnimatedIn/AnimatedIn";

import { DetailBackButton } from "./DetailBackButton";
import type { CommonDetailProps } from "./types";

export const CommonDetail: React.FunctionComponent<CommonDetailProps> = (props) => {
    const sections = props.sections || [];
    const hasSections = sections.length > 0;
    const hasMultipleSections = sections.length > 1;
    const share = (
        <ShareMenu
            title={props.shareTitle}
            text={props.shareText}
            url={window.location.href}
            serverURL={props.serverURL}
            subscriptionTarget={props.subscriptionTarget}
            repostLink={window.location.href}
            reportPath={props.reportPath}
        />
    );
    // With no other actions, Share sits beside the header instead of taking a row of its own.
    const shareInHeader = !props.actions;

    return (
        <AnimatedIn>
            <Flex
                flex={1}
                vertical
                gap={props.gap ?? 12}
                className={`EntityDetail${props.className ? ` ${props.className}` : ""}`}
            >
                <DetailPageTracker serverUrl={props.serverURL} />
                <DetailBackButton to={props.backTo} label={props.backLabel} />
                {shareInHeader ? (
                    <Flex justify="space-between" align="start" gap={16} className="EntityDetail__headerRow">
                        <div className="EntityDetail__headerMain">{props.header}</div>
                        <Flex align="center" className="EntityDetail__actions EntityDetail__actions--header">
                            {share}
                        </Flex>
                    </Flex>
                ) : (
                    props.header
                )}
                {props.beforeShare}
                {!shareInHeader && (
                    <>
                        <Divider />
                        <Flex wrap gap={12} align="center" className="EntityDetail__actions">
                            {props.actions}
                            {share}
                        </Flex>
                    </>
                )}
                {hasSections && <Divider />}
                {hasMultipleSections ? (
                    <Tabs
                        className="EntityDetail__tabs"
                        defaultActiveKey={sections[0]?.key}
                        items={sections.map((section) => ({
                            key: section.key,
                            label: section.label ?? section.key,
                            children: section.children,
                        }))}
                    />
                ) : (
                    sections[0]?.children
                )}
                {props.afterSections}
            </Flex>
        </AnimatedIn>
    );
};
