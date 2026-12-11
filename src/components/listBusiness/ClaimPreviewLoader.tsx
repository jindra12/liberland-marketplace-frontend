import * as React from "react";

import { Result, Skeleton } from "antd";

import { ClaimConfirmAction } from "./ClaimConfirmAction";
import { useCompanyClaimPreviewQuery } from "./hooks";
import { readListingError } from "./utils";

export interface ClaimPreviewLoaderProps {
    token: string;
    serverUrl: string;
}

export const ClaimPreviewLoader: React.FunctionComponent<ClaimPreviewLoaderProps> = (props) => {
    const previewQuery = useCompanyClaimPreviewQuery({ token: props.token, url: props.serverUrl }, { retry: false });
    const preview = previewQuery.data?.CompanyClaimPreview;
    if (previewQuery.isLoading) {
        return <Skeleton active />;
    }
    return preview ? (
        <ClaimConfirmAction preview={preview} token={props.token} serverUrl={props.serverUrl} />
    ) : (
        <Result status="warning" title={readListingError(previewQuery.error)} />
    );
};
