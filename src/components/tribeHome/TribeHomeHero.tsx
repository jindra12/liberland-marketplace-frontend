import * as React from "react";

import { Avatar, Empty, Flex, Typography } from "antd";

import { routes } from "../../routes";
import { RouteButton } from "../RouteButton";
import { getImage } from "../shared/image/utils";
import { MarketSearchBar } from "../splash/MarketSearchBar";

import { TRIBE_HOME_IMAGE_SIZE } from "./constants";
import type { TribeNetworkTribe } from "./types";

type TribeHomeHeroProps = {
    tribe: TribeNetworkTribe | undefined;
};

export const TribeHomeHero: React.FunctionComponent<TribeHomeHeroProps> = (props) => {
    if (!props.tribe) {
        return <Empty className="SplashPage__hero" description="This tribe could not be found." />;
    }

    const imageSrc = getImage(props.tribe);

    return (
        <Flex vertical gap={16} className="SplashPage__hero TribeHomePage__hero">
            <Flex gap={16} align="center">
                <Avatar
                    shape="circle"
                    size={TRIBE_HOME_IMAGE_SIZE}
                    src={imageSrc}
                    alt={props.tribe.image?.alt || props.tribe.name}
                    className="TribeHomePage__heroImage"
                >
                    {props.tribe.name.charAt(0).toUpperCase()}
                </Avatar>
                <Flex vertical gap={8} className="TribeHomePage__heroCopy">
                    <Typography.Title level={1} className="SplashPage__heroTitle">
                        {props.tribe.name}
                    </Typography.Title>
                    <Typography.Paragraph className="SplashPage__heroDescription">
                        Products, companies, jobs, ventures and posts from {props.tribe.name} and its connected tribes.
                    </Typography.Paragraph>
                </Flex>
            </Flex>
            <MarketSearchBar placeholder={`Search ${props.tribe.name} and all other tribes`} />
            <Flex gap={8} wrap className="SplashPage__heroActions">
                <RouteButton type="primary" to={routes.tribes.detail.getLink(props.tribe)}>
                    Tribe details
                </RouteButton>
                <RouteButton to={routes.home.route}>All listings</RouteButton>
            </Flex>
        </Flex>
    );
};
