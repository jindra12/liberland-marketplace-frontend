import * as React from "react";

export const WalletModalProvider: React.FunctionComponent<React.PropsWithChildren> = (props) => {
    return <>{props.children}</>;
};

export const useWalletModal = () => {
    return {
        setVisible: (_value: boolean) => undefined,
    };
};

export const WalletModalContext = React.createContext<ReturnType<typeof useWalletModal> | null>(null);

