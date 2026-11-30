import * as React from "react";

import { LoginOutlined, UserOutlined } from "@ant-design/icons";
import { Button, Dropdown, type MenuProps } from "antd";

import { getAccessToken } from "../gqlFetcher";

import { buildSignOutParameters } from "./auth/utils";
import { buildAccountMenuItems, hasAnyLoggedInServer, parseAccountMenuValue } from "./authButton/utils";
import { useCartSecrets } from "./cart/cartSecrets";
import { removeCartSecretForServer } from "./cart/utils";
import type { EndpointAction } from "./EndpointAuthAction/types";
import { useEndpointAuthAction } from "./EndpointAuthAction/useEndpointAuthAction";

type LoginButtonSelectProps = {
    returnTo: string;
    className?: string;
};

export const LoginButtonSelect: React.FunctionComponent<LoginButtonSelectProps> = (props) => {
    const { urls, runWithTargetAuthUrl } = useEndpointAuthAction();
    const [, setCartSecrets] = useCartSecrets();
    // Saved cart access is per browser, so the next person to sign in must not inherit this server's cart.
    const buildSignOutAction =
        (serverUrl: string): EndpointAction =>
        async (currentAuth) => {
            setCartSecrets((current) => removeCartSecretForServer(current, serverUrl));
            await currentAuth.signoutRedirect(buildSignOutParameters(props.returnTo));
        };
    const hasLoggedInServer = hasAnyLoggedInServer(urls);
    const loginEndpoints = urls.filter((endpoint) => !getAccessToken(endpoint.value));
    const logoutEndpoints = urls.filter((endpoint) => Boolean(getAccessToken(endpoint.value)));
    const hasSingleLoginEndpoint = loginEndpoints.length === 1 && logoutEndpoints.length === 0;
    const hasSingleLogoutEndpoint = logoutEndpoints.length === 1 && loginEndpoints.length === 0;
    const className = props.className ? `LoginButton ${props.className}` : "LoginButton";
    const label = hasSingleLogoutEndpoint ? "Log out" : hasLoggedInServer ? "Accounts" : "Log in";
    const icon = hasLoggedInServer ? <UserOutlined /> : <LoginOutlined />;

    const menu: MenuProps = {
        items: buildAccountMenuItems(urls),
        onClick: async ({ key }) => {
            const parsed = parseAccountMenuValue(key);

            if (!parsed) {
                return;
            }

            if (parsed.action === "login") {
                await runWithTargetAuthUrl(parsed.targetAuthUrl, async (currentAuth) => {
                    await currentAuth.signinRedirect({
                        state: props.returnTo,
                    });
                });
                return;
            }

            await runWithTargetAuthUrl(parsed.targetAuthUrl, buildSignOutAction(parsed.targetAuthUrl));
        },
    };

    if (hasSingleLoginEndpoint || hasSingleLogoutEndpoint) {
        const [onlyEndpoint] = hasSingleLoginEndpoint ? loginEndpoints : logoutEndpoints;

        return (
            <Button
                className={className}
                size="large"
                icon={icon}
                onClick={async () => {
                    if (hasSingleLoginEndpoint) {
                        await runWithTargetAuthUrl(onlyEndpoint.value, async (currentAuth) => {
                            await currentAuth.signinRedirect({
                                state: props.returnTo,
                            });
                        });
                        return;
                    }

                    await runWithTargetAuthUrl(onlyEndpoint.value, buildSignOutAction(onlyEndpoint.value));
                }}
            >
                <span className="LoginButton__label">{label}</span>
            </Button>
        );
    }

    return (
        <Dropdown
            menu={menu}
            trigger={["click"]}
            placement="bottomRight"
            overlayClassName="LoginButton__menu"
        >
            <Button
                className={className}
                size="large"
                icon={icon}
            >
                <span className="LoginButton__label">{label}</span>
            </Button>
        </Dropdown>
    );
};
