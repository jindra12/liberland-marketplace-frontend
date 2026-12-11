import * as React from "react";

import { useSearchParams } from "react-router-dom";

import { Flex, Result, Typography } from "antd";

import { useEndpointContext } from "../EndpointContext";

import { ClaimPreviewLoader } from "./ClaimPreviewLoader";
import { isKnownServerUrl } from "./utils";

/** Opened from the claim email by the business itself; it needs no account to confirm. */
export const ClaimConfirmPage: React.FunctionComponent = () => {
    const [searchParams] = useSearchParams();
    const endpoint = useEndpointContext();
    const token = searchParams.get("token");
    const serverUrl = searchParams.get("serverUrl") || endpoint.authUrl;
    return (
        <Flex vertical gap="middle" className="ListBusiness">
            <Typography.Title level={1}>Confirm who manages your listing</Typography.Title>
            {token && isKnownServerUrl(serverUrl, endpoint.urls, endpoint.authUrl) ? (
                <ClaimPreviewLoader token={token} serverUrl={serverUrl} />
            ) : (
                <Result status="warning" title="This link is incomplete. Open it again from the email." />
            )}
        </Flex>
    );
};
