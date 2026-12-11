import * as React from "react";

import { Alert, Flex, List, Typography } from "antd";

import { RouteButton } from "../RouteButton";

import { ClaimListing } from "./ClaimListing";
import type { ExistingCompanyListing, ListParams } from "./types";
import { toSitePath } from "./utils";

export interface ExistingListingsProps {
    existing: ExistingCompanyListing[];
    params: ListParams;
    serverUrl: string;
    claimId: string | null;
    onContinued: () => void;
}

export const ExistingListings: React.FunctionComponent<ExistingListingsProps> = (props) => (
    <Flex vertical gap="middle">
        <Alert
            type="info"
            showIcon
            message="NSwap already lists this business"
            description="If it is yours, claim it. NSwap emails a confirmation link to the business's own contact address, and once it is confirmed the listing, with its products, moves to your account."
        />
        <List
            dataSource={props.existing}
            renderItem={(listing) => (
                <List.Item
                    actions={[
                        <RouteButton key="view" to={toSitePath(listing.url)}>
                            View listing
                        </RouteButton>,
                    ]}
                >
                    <Flex vertical gap="small">
                        <Typography.Text strong>{listing.name}</Typography.Text>
                        {listing.claimable ? (
                            <ClaimListing
                                listing={listing}
                                params={props.params}
                                serverUrl={props.serverUrl}
                                autoClaim={props.claimId === listing.id}
                                onContinued={props.onContinued}
                            />
                        ) : (
                            <Typography.Text type="secondary">
                                Its owner manages this listing. Contact them through it.
                            </Typography.Text>
                        )}
                    </Flex>
                </List.Item>
            )}
        />
    </Flex>
);
