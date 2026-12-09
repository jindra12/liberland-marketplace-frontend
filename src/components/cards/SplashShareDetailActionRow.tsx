import * as React from "react";

import { Flex } from "antd";

import { RouteButton } from "../RouteButton";
import { ShareMenu } from "../share/ShareMenu";

type SplashShareDetailActionRowProps = {
    detailPath: string;
    title: string;
    text: string;
};
export const SplashShareDetailActionRow: React.FunctionComponent<SplashShareDetailActionRowProps> = (props) => {
    return (
        <Flex gap={4} align="center" className="SplashEntityCard__inlineActions">
            <RouteButton to={props.detailPath} type="primary" size="small">
                Details
            </RouteButton>
            <ShareMenu
                url={`${window.location.origin}${props.detailPath}`}
                title={props.title}
                text={props.text}
                size="small"
                type="text"
            />
        </Flex>
    );
};
