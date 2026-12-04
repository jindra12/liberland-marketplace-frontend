import * as React from "react";

import { Empty, Flex, Skeleton, Typography } from "antd";

import { routes } from "../../routes";
import { RouteButton } from "../RouteButton";

import type { TribeNetworkTribe } from "./types";

type TribeHomeHeroProps = {
    tribe: TribeNetworkTribe | undefined;
    loading: boolean;
};

export const TribeHomeHero: React.FunctionComponent<TribeHomeHeroProps> = (props) => {
    if (props.loading) {
        return <Skeleton active paragraph={{ rows: 2 }} className="SplashPage__hero" />;
    }

    if (!props.tribe) {
        return <Empty className="SplashPage__hero" description="This tribe could not be found on its marketplace." />;
    }

    return (
        <Flex vertical gap={16} className="SplashPage__hero TribeHomePage__hero">
            <Flex vertical gap={8}>
                <Typography.Title level={1} className="SplashPage__heroTitle">
                    {props.tribe.name}
                </Typography.Title>
                <Typography.Paragraph className="SplashPage__heroDescription">
                    Products, companies, jobs, ventures and posts from {props.tribe.name} and its connected tribes.
                </Typography.Paragraph>
            </Flex>
            <Flex gap={8} wrap className="SplashPage__heroActions">
                <RouteButton type="primary" to={routes.tribes.detail.getLink(props.tribe)}>
                    Tribe details
                </RouteButton>
                <RouteButton to={routes.home.route}>Whole marketplace</RouteButton>
            </Flex>
        </Flex>
    );
};
