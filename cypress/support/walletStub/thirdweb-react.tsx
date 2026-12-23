import * as React from "react";
import { Card, Typography } from "antd";
import type { CheckoutWidgetProps } from "thirdweb/react";

import { connectThirdwebWalletStub, paymentBroadcastCounts, type WalletStubState, useWalletStubState } from "./state";

type ConnectButtonProps = {
    connectButton?: {
        className?: string;
        label?: React.ReactNode;
    };
    detailsButton?: {
        className?: string;
        label?: React.ReactNode;
    };
};

type UseConnectModalResult = {
    connect: () => Promise<{
        getAccount: () => {
            address: string;
        } | null;
        id: string;
    }>;
    isConnecting: boolean;
};

type ConnectionManagerStub = {
    id: "connection-manager-stub";
};

const connectionManagerStub: ConnectionManagerStub = { id: "connection-manager-stub" };

export const ThirdwebProvider: React.FunctionComponent<
    React.PropsWithChildren<{ connectionManager?: ConnectionManagerStub }>
> = (props) => {
    return <>{props.children}</>;
};

export const useConnectionManager = (): ConnectionManagerStub => {
    return connectionManagerStub;
};

export const CheckoutWidget: React.FunctionComponent<CheckoutWidgetProps> = (props) => (
    <Card title="Thirdweb checkout (test double)" data-cy="thirdweb-checkout">
        <Typography.Paragraph>Amount: {String(props.amount)}</Typography.Paragraph>
        <Typography.Paragraph>Recipient: {props.seller}</Typography.Paragraph>
    </Card>
);

export const ConnectButton: React.FunctionComponent<ConnectButtonProps> = (props) => {
    const walletState = useWalletStubState();
    const isConnected = Boolean(walletState.thirdweb.account);

    const handleClick = () => {
        if (!isConnected) {
            connectThirdwebWalletStub();
        }
    };

    const label = isConnected
        ? (props.detailsButton?.label ?? props.connectButton?.label ?? "Connected")
        : (props.connectButton?.label ?? "Connect");
    const className = isConnected ? props.detailsButton?.className : props.connectButton?.className;

    return (
        <button type="button" className={className} onClick={handleClick}>
            {label}
        </button>
    );
};

export const useActiveAccount = (): WalletStubState["thirdweb"]["account"] => {
    return useWalletStubState().thirdweb.account;
};

export const useActiveWallet = (): WalletStubState["thirdweb"]["wallet"] => {
    return useWalletStubState().thirdweb.wallet;
};

export const useSendTransaction = () => {
    return {
        mutateAsync: async () => {
            paymentBroadcastCounts.ethereum += 1;
            return { transactionHash: `0x${"ab".repeat(32)}` };
        },
        isPending: false,
        isError: false,
        isSuccess: false,
    };
};

export const useConnectModal = (): UseConnectModalResult => {
    return {
        connect: async () => {
            connectThirdwebWalletStub();

            return {
                getAccount: () => {
                    return {
                        address: "0xWalletStub111",
                    };
                },
                id: "wallet-stub",
            };
        },
        isConnecting: false,
    };
};
