import * as React from "react";

import { useWalletChunk } from "./useWalletChunk";
import { WalletBoundary } from "./WalletBoundary";

/**
 * Code-splits a component that uses a wallet and renders it inside a WalletBoundary.
 * Its chunk is fetched together with the wallet providers instead of after them.
 */
export const lazyWalletComponent = <Props extends object>(load: () => Promise<React.ComponentType<Props>>) => {
    const WalletComponent: React.FunctionComponent<Props> = (props) => {
        const component = useWalletChunk(load, true);

        return <WalletBoundary component={component} componentProps={props} />;
    };

    return WalletComponent;
};
