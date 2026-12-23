import * as React from "react";

import { ThirdwebProvider } from "thirdweb/react";

import { SolanaContext } from "../SolanaContext";
import { TronContext } from "../TronContext";

import type { WalletValuesCaptureProps } from "./types";
import { WalletValuesCapture } from "./WalletValuesCapture";

/**
 * Memoized so that the host re-rendering with captured values does not re-render the providers,
 * which would hand back fresh context objects and capture them again.
 */
export const WalletHostRuntime = React.memo<WalletValuesCaptureProps>((props) => (
    <TronContext>
        <SolanaContext>
            <ThirdwebProvider>
                <WalletValuesCapture onValuesChange={props.onValuesChange} />
            </ThirdwebProvider>
        </SolanaContext>
    </TronContext>
));

WalletHostRuntime.displayName = "WalletHostRuntime";
