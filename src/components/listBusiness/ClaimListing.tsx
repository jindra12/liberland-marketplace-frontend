import * as React from "react";

import { useAuth } from "react-oidc-context";

import { Alert, Button, Flex } from "antd";

import { AutoStart } from "./AutoStart";
import { LIST_CLAIM_PARAM } from "./constants";
import { useClaimCompanyListingMutation } from "./hooks";
import type { ExistingCompanyListing, ListParams } from "./types";
import { buildListPath, readListingError } from "./utils";

export interface ClaimListingProps {
    listing: ExistingCompanyListing;
    params: ListParams;
    serverUrl: string;
    autoClaim: boolean;
    onContinued: () => void;
}

export const ClaimListing: React.FunctionComponent<ClaimListingProps> = (props) => {
    const auth = useAuth();
    const claim = useClaimCompanyListingMutation();
    const start = async () => {
        if (!auth.isAuthenticated) {
            await auth.signinRedirect({ state: buildListPath(props.params, { [LIST_CLAIM_PARAM]: props.listing.id }) });
            return;
        }
        claim.mutate({ id: props.listing.id, url: props.serverUrl });
    };
    const result = claim.data?.claimCompanyListing;

    if (result) {
        return result.status === "sent" ? (
            <Alert
                type="success"
                showIcon
                message={`We emailed ${result.sentTo}`}
                description="Open the link in that email to confirm. The listing then moves to your account."
            />
        ) : (
            <Alert
                type="info"
                showIcon
                message="NSwap will check your claim"
                description="This business has no contact address to confirm with, so NSwap's team will review your request and reply by email."
            />
        );
    }
    return (
        <Flex vertical gap="small">
            <Button type="primary" loading={claim.isPending} onClick={start}>
                {auth.isAuthenticated ? "This is my business" : "This is my business: sign in to claim it"}
            </Button>
            {claim.error ? <Alert type="error" showIcon message={readListingError(claim.error)} /> : null}
            {props.autoClaim && auth.isAuthenticated && claim.isIdle && (
                <AutoStart
                    onStart={() => {
                        props.onContinued();
                        claim.mutate({ id: props.listing.id, url: props.serverUrl });
                    }}
                />
            )}
        </Flex>
    );
};
