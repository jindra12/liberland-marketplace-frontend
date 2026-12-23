import * as React from "react";

import type { WalletBridgeValues, WalletHostContextValue, WalletHostModules } from "./types";
import { useWalletChunk } from "./useWalletChunk";

const WalletHostContext = React.createContext<WalletHostContextValue | null>(null);

const loadWalletHostModules = async (): Promise<WalletHostModules> => {
    const [{ WalletHostRuntime }, { WalletBridge }] = await Promise.all([
        import("./WalletHostRuntime"),
        import("./WalletBridge"),
    ]);
    return { Runtime: WalletHostRuntime, Bridge: WalletBridge };
};

/**
 * Mounts the Tron, Solana and Thirdweb providers the first time a WalletBoundary asks for them,
 * then keeps them mounted for the rest of the session, as a sibling of the app rather than a wrapper,
 * so mounting them never remounts the app.
 */
export const WalletHostProvider: React.FunctionComponent<React.PropsWithChildren> = (props) => {
    const [values, setValues] = React.useState<WalletBridgeValues | null>(null);
    const modules = useWalletChunk(loadWalletHostModules, false);

    return (
        <WalletHostContext.Provider value={{ values, modules }}>
            {props.children}
            {modules.value && <modules.value.Runtime onValuesChange={setValues} />}
        </WalletHostContext.Provider>
    );
};

export const useWalletHost = (): WalletHostContextValue => {
    const context = React.useContext(WalletHostContext);
    if (!context) {
        throw new Error("useWalletHost must be used within WalletHostProvider");
    }
    return context;
};
