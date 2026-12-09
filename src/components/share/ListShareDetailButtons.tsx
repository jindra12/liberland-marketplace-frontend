import * as React from "react";

import { Flex } from "antd";
import type { ButtonProps } from "antd";

import { RouteButton } from "../RouteButton";

import { ShareMenu } from "./ShareMenu";
import type { SubscriptionTarget } from "./SubscribeButton/types";

type ListShareDetailButtonsProps = {
    detailPath: string;
    title?: string | null;
    text: string;
    size?: ButtonProps["size"];
    subscriptionTarget?: SubscriptionTarget | null;
};

export const ListShareDetailButtons: React.FunctionComponent<ListShareDetailButtonsProps> = (props) => {
    return (
        <Flex wrap align="center" gap={8} className="ListShareDetailButtons">
            <RouteButton
                to={props.detailPath}
                type="primary"
                size={props.size || "middle"}
                className="ActionBtn ListShareDetailButtons__details"
            >
                Details
            </RouteButton>
            <ShareMenu
                url={`${window.location.origin}${props.detailPath}`}
                title={props.title || props.text}
                text={props.text}
                size={props.size || "middle"}
                type="text"
                subscriptionTarget={props.subscriptionTarget}
            />
        </Flex>
    );
};
