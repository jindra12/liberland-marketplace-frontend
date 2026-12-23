import * as React from "react";

import { ConnectionContext, WalletContext as SolanaWalletContext } from "@solana/wallet-adapter-react";
import { WalletModalContext as SolanaWalletModalContext } from "@solana/wallet-adapter-react-ui";
import { WalletContext as TronWalletContext } from "@tronweb3/tronwallet-adapter-react-hooks";
import { WalletModalContext as TronWalletModalContext } from "@tronweb3/tronwallet-adapter-react-ui";
import { ThirdwebProvider } from "thirdweb/react";

import type { WalletBridgeProps } from "./types";

/**
 * Re-provides the host's wallet contexts to a subtree. Thirdweb keeps its state in the shared connection
 * manager, so this ThirdwebProvider sees the same connected wallets as the host's.
 */
export const WalletBridge: React.FunctionComponent<WalletBridgeProps> = (props) => (
    <TronWalletContext.Provider value={props.values.tronWallet}>
        <TronWalletModalContext.Provider value={props.values.tronWalletModal}>
            <ConnectionContext.Provider value={props.values.solanaConnection}>
                <SolanaWalletContext.Provider value={props.values.solanaWallet}>
                    <SolanaWalletModalContext.Provider value={props.values.solanaWalletModal}>
                        <ThirdwebProvider connectionManager={props.values.thirdwebConnectionManager}>
                            {props.children}
                        </ThirdwebProvider>
                    </SolanaWalletModalContext.Provider>
                </SolanaWalletContext.Provider>
            </ConnectionContext.Provider>
        </TronWalletModalContext.Provider>
    </TronWalletContext.Provider>
);
