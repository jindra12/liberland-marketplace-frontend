import type {
    ConnectionContextState,
    WalletContextState as SolanaWalletContextState,
} from "@solana/wallet-adapter-react";
import type { WalletModalContextState as SolanaWalletModalContextState } from "@solana/wallet-adapter-react-ui";
import type { WalletContextState as TronWalletContextState } from "@tronweb3/tronwallet-adapter-react-hooks";
import type { WalletModalContextProps as TronWalletModalContextState } from "@tronweb3/tronwallet-adapter-react-ui";
import type { ConnectionManager } from "thirdweb/wallets";

/** Context values of the single wallet provider tree, re-provided wherever a wallet is used. */
export interface WalletBridgeValues {
    solanaConnection: ConnectionContextState;
    solanaWallet: SolanaWalletContextState;
    solanaWalletModal: SolanaWalletModalContextState;
    tronWallet: TronWalletContextState;
    tronWalletModal: TronWalletModalContextState;
    thirdwebConnectionManager: ConnectionManager;
}

/** A code-split wallet module that is downloaded with retries, and can be retried again after the last attempt fails. */
export interface WalletChunk<T> {
    value: T | undefined;
    failed: boolean;
    /** Starts the download if it has not started yet. */
    request: () => void;
    retry: () => void;
}

/** The provider tree and the bridge that re-provides its values, downloaded together. */
export interface WalletHostModules {
    Runtime: React.ComponentType<WalletValuesCaptureProps>;
    Bridge: React.ComponentType<WalletBridgeProps>;
}

export interface WalletHostContextValue {
    values: WalletBridgeValues | null;
    modules: WalletChunk<WalletHostModules>;
}

export interface WalletBoundaryProps<Props extends object> {
    component: WalletChunk<React.ComponentType<Props>>;
    componentProps: Props;
}

export interface WalletLoadErrorProps {
    onRetry: () => void;
}

export interface WalletValuesCaptureProps {
    onValuesChange: (values: WalletBridgeValues) => void;
}

export interface WalletBridgeProps {
    children: React.ReactNode;
    values: WalletBridgeValues;
}
