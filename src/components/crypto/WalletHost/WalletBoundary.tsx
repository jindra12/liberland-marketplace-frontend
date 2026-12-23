import * as React from "react";

import { Spin } from "antd";

import type { WalletBoundaryProps } from "./types";
import { retryFailedWalletChunks } from "./utils";
import { useWalletHost } from "./WalletHostProvider";
import { WalletLoadError } from "./WalletLoadError";

/**
 * Renders a code-split wallet component inside the wallet providers, loading them on first use. A download that still
 * fails after retrying shows a Retry button here instead of breaking the page.
 */
export const WalletBoundary = <Props extends object>(props: WalletBoundaryProps<Props>) => {
    const host = useWalletHost();
    const { request } = host.modules;

    React.useEffect(request, [request]);

    if (host.modules.failed || props.component.failed) {
        return <WalletLoadError onRetry={() => retryFailedWalletChunks([host.modules, props.component])} />;
    }
    if (!host.values || !host.modules.value || !props.component.value) {
        return <Spin />;
    }

    return (
        <host.modules.value.Bridge values={host.values}>
            <props.component.value {...props.componentProps} />
        </host.modules.value.Bridge>
    );
};
