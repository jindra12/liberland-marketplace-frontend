import * as React from "react";

import { Navigate, useLocation } from "react-router-dom";

import { Flex } from "antd";

import { getTribeSlugPath } from "../../routes";
import { Loader } from "../Loader";
import { MarketAccordion } from "../splash/MarketAccordion";
import { MarketSearchResults } from "../splash/MarketSearchResults";
import { useMarketSearchTerm } from "../splash/useMarketSearch";
import { useTribeContext } from "../tribeContext/TribeContext";

import { TribeHomeHero } from "./TribeHomeHero";
import { useTribeHome } from "./useTribeHome";

type TribeHomePageProps = {
    tribeId: string;
    serverUrl: string;
};

export const TribeHomePage: React.FunctionComponent<TribeHomePageProps> = (props) => {
    const home = useTribeHome(props.tribeId, props.serverUrl);
    const location = useLocation();
    const { setActiveTribe } = useTribeContext();
    const { term } = useMarketSearchTerm();
    const tribe = home.tribe;
    const searchScope = tribe
        ? { id: tribe.id, serverURL: tribe.serverURL || props.serverUrl, name: tribe.name, slug: tribe.slug }
        : undefined;
    const slugPath = tribe ? getTribeSlugPath({ ...tribe, serverURL: tribe.serverURL || props.serverUrl }) : undefined;

    // Visiting a tribe's homepage enters it: top-level links then list its items first.
    React.useEffect(() => {
        if (tribe) {
            const serverURL = tribe.serverURL || props.serverUrl;
            setActiveTribe({ id: tribe.id, serverURL, name: tribe.name, slug: tribe.slug });
        }
    }, [props.serverUrl, setActiveTribe, tribe]);

    if (slugPath && location.pathname !== slugPath) {
        return <Navigate replace to={{ pathname: slugPath, search: location.search, hash: location.hash }} />;
    }

    return (
        <Loader query={home.network}>
            {() => (
                <Flex vertical gap={32} className="SplashPage TribeHomePage">
                    <TribeHomeHero tribe={tribe} />
                    {tribe && (
                        <Flex vertical className="SplashPage__sections">
                            {term ? (
                                <MarketSearchResults tribe={searchScope} />
                            ) : (
                                <MarketAccordion model={home.model} />
                            )}
                        </Flex>
                    )}
                </Flex>
            )}
        </Loader>
    );
};
