import * as React from "react";

import { Connection } from "./solana-web3";
import {
    connectSolanaWalletStub,
    disconnectSolanaWalletStub,
    paymentBroadcastCounts,
    useWalletStubState,
} from "./state";

type WalletAdapter = {
    name: string;
};

type SolanaWallet = {
    adapter: WalletAdapter;
    readyState: "Installed";
};

type PublicKeyStub = {
    toBase58: () => string;
};

const toPublicKeyStub = (value: string): PublicKeyStub => {
    return {
        toBase58: () => value,
    };
};

const connectionStub = new Connection();

export const useConnection = () => {
    return { connection: connectionStub };
};

export const ConnectionContext = React.createContext<ReturnType<typeof useConnection> | null>(null);

export const ConnectionProvider: React.FunctionComponent<React.PropsWithChildren<{ endpoint: string }>> = (props) => {
    return <>{props.children}</>;
};

export const WalletProvider: React.FunctionComponent<
    React.PropsWithChildren<{ wallets: Array<{ name?: string }>; autoConnect?: boolean }>
> = (props) => {
    return <>{props.children}</>;
};

export const useWallet = () => {
    const walletState = useWalletStubState();

    const connect = async () => {
        connectSolanaWalletStub();
    };

    const disconnect = async () => {
        disconnectSolanaWalletStub();
    };

    const wallet: SolanaWallet = {
        adapter: {
            name: walletState.solana.walletName,
        },
        readyState: "Installed",
    };

    return {
        connected: walletState.solana.connected,
        connecting: false,
        connect,
        disconnect,
        publicKey:
            walletState.solana.connected && walletState.solana.publicKey
                ? toPublicKeyStub(walletState.solana.publicKey)
                : undefined,
        select: (_wallet: null) => undefined,
        sendTransaction: async () => {
            paymentBroadcastCounts.solana += 1;
            return "solana-tx-stub";
        },
        wallet,
    };
};

export const WalletContext = React.createContext<ReturnType<typeof useWallet> | null>(null);
