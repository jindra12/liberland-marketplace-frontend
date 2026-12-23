import * as React from "react";

import { HelmetProvider } from "react-helmet-async";


import { CypressHistorySupport } from "cypress-react-router";

import { AppAnalyticsProvider } from "./analytics/AppAnalyticsProvider";
import { AntProvider } from "./AntProvider";
import { AppRouter } from "./AppRouter";
import { AppRouteTitle } from "./AppRouteTitle";
import { LoginSuccessMessageService } from "./auth/LoginSuccessMessageService";
import { AuthContextProvider } from "./AuthContext";
import { CartMutationProvider } from "./cart/CartMutationContext";
import { WalletHostProvider } from "./crypto/WalletHost/WalletHostProvider";
import { DisclaimersService } from "./disclaimers/DisclaimersService";
import { EndpointContextProvider } from "./EndpointContext";
import { EndpointPendingActionHost } from "./EndpointPendingActionHost";
import { SyndicationNsfwService } from "./endpoints/SyndicationNsfwService";
import { AppErrorBoundary } from "./ErrorBoundary/AppErrorBoundary";
import { NavigationOriginProvider } from "./navigationOrigin/NavigationOriginContext";
import { RouteScrollToTop } from "./RouteScrollToTop";
import { TribeContextProvider } from "./tribeContext/TribeContext";

export interface AppProvidersProps {
    children: React.ReactNode;
}

export const AppProviders: React.FunctionComponent<AppProvidersProps> = (props) => {
    return (
        <HelmetProvider>
            <EndpointContextProvider>
                <WalletHostProvider>
                    <AppRouter>
                        <AuthContextProvider>
                            <EndpointPendingActionHost />
                            <CypressHistorySupport />
                            <AppAnalyticsProvider>
                                <AntProvider>
                                    <LoginSuccessMessageService />
                                    <AppErrorBoundary>
                                        <AppRouteTitle />
                                        <RouteScrollToTop>
                                            <NavigationOriginProvider>
                                                <TribeContextProvider>
                                                    <CartMutationProvider>
                                                        <SyndicationNsfwService>
                                                            <DisclaimersService>
                                                                {props.children}
                                                            </DisclaimersService>
                                                        </SyndicationNsfwService>
                                                    </CartMutationProvider>
                                                </TribeContextProvider>
                                            </NavigationOriginProvider>
                                        </RouteScrollToTop>
                                    </AppErrorBoundary>
                                </AntProvider>
                            </AppAnalyticsProvider>
                        </AuthContextProvider>
                    </AppRouter>
                </WalletHostProvider>
            </EndpointContextProvider>
        </HelmetProvider>
    );
};
