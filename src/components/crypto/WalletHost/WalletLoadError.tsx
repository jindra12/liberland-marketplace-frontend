import * as React from "react";

import { Alert, Button } from "antd";

import type { WalletLoadErrorProps } from "./types";

/** Shown in place of a wallet or payment screen when its code still could not be downloaded after retrying. */
export const WalletLoadError: React.FunctionComponent<WalletLoadErrorProps> = (props) => (
    <Alert
        type="warning"
        showIcon
        message="Wallet tools could not load. Check your connection and try again."
        action={<Button onClick={props.onRetry}>Retry</Button>}
    />
);
