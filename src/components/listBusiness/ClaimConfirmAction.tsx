import * as React from "react";

import { Alert, Button, Flex, Result, Typography } from "antd";

import type { CompanyClaimPreview } from "../../generated/graphql";
import { routes } from "../../routes";
import { RouteButton } from "../RouteButton";

import { useConfirmCompanyClaimMutation } from "./hooks";
import { readListingError, toSitePath } from "./utils";

export interface ClaimConfirmActionProps {
    preview: CompanyClaimPreview;
    token: string;
    serverUrl: string;
}

export const ClaimConfirmAction: React.FunctionComponent<ClaimConfirmActionProps> = (props) => {
    const confirm = useConfirmCompanyClaimMutation();
    const confirmed = confirm.data?.confirmCompanyClaim;

    if (confirmed) {
        return (
            <Result
                status="success"
                title={`${props.preview.claimantName} now manages ${confirmed.name} on NSwap`}
                extra={
                    <RouteButton type="primary" to={toSitePath(confirmed.url)}>
                        View the listing
                    </RouteButton>
                }
            />
        );
    }
    return (
        <Flex vertical gap="middle" className="ListBusiness__form">
            <Typography.Paragraph>
                <Typography.Text strong>{props.preview.claimantName}</Typography.Text> ({props.preview.claimantEmail})
                asked to manage the NSwap listing for{" "}
                <Typography.Text strong>{props.preview.companyName}</Typography.Text>
                {props.preview.website ? ` (${props.preview.website})` : ""}. NSwap sent this request to {props.preview.sentTo},
                the business&apos;s contact address.
            </Typography.Paragraph>
            <Typography.Paragraph>
                Confirm only if this person should manage your listing. They will be able to edit it and its products.
            </Typography.Paragraph>
            {confirm.error ? <Alert type="error" showIcon message={readListingError(confirm.error)} /> : null}
            <Flex gap="small" wrap>
                <Button
                    type="primary"
                    loading={confirm.isPending}
                    onClick={() => {
                        confirm.mutate({ token: props.token, url: props.serverUrl });
                    }}
                >
                    Yes, they manage {props.preview.companyName}
                </Button>
                <RouteButton to={routes.home.route}>No, ignore this request</RouteButton>
            </Flex>
        </Flex>
    );
};
