import * as React from "react";

import { Flex } from "antd";

import { Loader } from "../Loader";
import { MarketAccordion } from "../splash/MarketAccordion";

import { TribeHomeHero } from "./TribeHomeHero";
import { useTribeHome } from "./useTribeHome";

type TribeHomePageProps = {
    tribeId: string;
    serverUrl: string;
};

export const TribeHomePage: React.FunctionComponent<TribeHomePageProps> = (props) => {
    const home = useTribeHome(props.tribeId, props.serverUrl);

    return (
        <Loader query={home.network}>
            {() => (
                <Flex vertical gap={32} className="SplashPage TribeHomePage">
                    <TribeHomeHero tribe={home.tribe} />
                    {home.tribe && (
                        <Flex vertical className="SplashPage__sections">
                            <MarketAccordion model={home.model} />
                        </Flex>
                    )}
                </Flex>
            )}
        </Loader>
    );
};
