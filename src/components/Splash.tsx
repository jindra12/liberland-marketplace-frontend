import * as React from "react";

import { Flex, Typography } from "antd";

import { routes } from "../routes";

import { RouteButton } from "./RouteButton";
import { MarketAccordion } from "./splash/MarketAccordion";
import { MarketSearchBar } from "./splash/MarketSearchBar";
import { MarketSearchResults } from "./splash/MarketSearchResults";
import { useMarketAccordion } from "./splash/useMarketAccordion";
import { useMarketSearchTerm } from "./splash/useMarketSearch";

const Splash: React.FunctionComponent = () => {
    const model = useMarketAccordion();
    const { term } = useMarketSearchTerm();

    return (
        <Flex vertical gap={32} className="SplashPage">
            <Flex vertical gap={16} className="SplashPage__hero">
                <Flex vertical gap={8}>
                    <Typography.Title level={1} className="SplashPage__heroTitle">
                        Marketplace
                    </Typography.Title>
                    <Typography.Paragraph className="SplashPage__heroDescription">
                        Browse products, companies, jobs and ventures across tribes.
                    </Typography.Paragraph>
                </Flex>
                <MarketSearchBar placeholder="Search products, companies, jobs, ventures, posts and tribes" />
                <Flex gap={8} wrap className="SplashPage__heroActions">
                    <RouteButton to={routes.productsServices.route}>Products and services</RouteButton>
                    <RouteButton to={routes.companies.route}>Companies</RouteButton>
                    <RouteButton to={routes.jobs.route}>Jobs</RouteButton>
                    <RouteButton to={routes.ventures.route}>Ventures</RouteButton>
                    <RouteButton to={routes.tribes.route}>Tribes</RouteButton>
                </Flex>
            </Flex>
            <Flex vertical className="SplashPage__sections">
                {term ? <MarketSearchResults /> : <MarketAccordion model={model} />}
            </Flex>
        </Flex>
    );
};

export default Splash;
