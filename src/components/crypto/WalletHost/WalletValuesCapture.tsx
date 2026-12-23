import * as React from "react";

import { useConnection, useWallet as useSolanaWallet } from "@solana/wallet-adapter-react";
import { useWalletModal as useSolanaWalletModal } from "@solana/wallet-adapter-react-ui";
import { useWallet as useTronWallet } from "@tronweb3/tronwallet-adapter-react-hooks";
import { useWalletModal as useTronWalletModal } from "@tronweb3/tronwallet-adapter-react-ui";
import { useConnectionManager } from "thirdweb/react";

import type { WalletValuesCaptureProps } from "./types";

/** Reads the wallet providers' context values and reports every change to the host. */
export const WalletValuesCapture: React.FunctionComponent<WalletValuesCaptureProps> = (props) => {
    const solanaConnection = useConnection();
    const solanaWallet = useSolanaWallet();
    const solanaWalletModal = useSolanaWalletModal();
    const tronWallet = useTronWallet();
    const tronWalletModal = useTronWalletModal();
    const thirdwebConnectionManager = useConnectionManager();

    // A layout effect hands the change to the bridges before the browser paints, as a direct provider would.
    React.useLayoutEffect(() => {
        props.onValuesChange({
            solanaConnection,
            solanaWallet,
            solanaWalletModal,
            tronWallet,
            tronWalletModal,
            thirdwebConnectionManager,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [solanaConnection, solanaWallet, solanaWalletModal, tronWallet, tronWalletModal, thirdwebConnectionManager]);

    return null;
};
