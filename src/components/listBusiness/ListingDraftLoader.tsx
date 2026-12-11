import * as React from "react";

import { useQuery } from "@tanstack/react-query";

import { Alert, Button, Skeleton } from "antd";
import useLocalStorage from "use-local-storage";

import { PENDING_LISTING_STORAGE_KEY } from "./constants";
import { ExistingListings } from "./ExistingListings";
import { ListingPublisher } from "./ListingPublisher";
import type { ListParams, PendingListing } from "./types";
import { fetchListingDraft, readListingError, readPendingValues } from "./utils";

export interface ListingDraftLoaderProps {
    params: ListParams;
    website: string;
    serverUrl: string;
    continuePublish: boolean;
    claimId: string | null;
    onContinued: () => void;
}

/** Drafts the listing from the website, then offers a claim if NSwap already lists it, else the draft to publish. */
export const ListingDraftLoader: React.FunctionComponent<ListingDraftLoaderProps> = (props) => {
    const draftQuery = useQuery({
        queryKey: ["company-listing-draft", props.serverUrl, props.website],
        queryFn: () => fetchListingDraft(props.serverUrl, props.website),
        retry: false,
        staleTime: Infinity,
    });
    const [pending, setPending] = useLocalStorage<PendingListing | undefined>(PENDING_LISTING_STORAGE_KEY, undefined);

    if (draftQuery.isLoading) {
        return <Skeleton active paragraph={{ rows: 6 }} />;
    }
    if (!draftQuery.data) {
        return (
            <Alert
                type="error"
                showIcon
                message={readListingError(draftQuery.error)}
                action={<Button onClick={() => draftQuery.refetch()}>Try again</Button>}
            />
        );
    }
    return draftQuery.data.existing.length > 0 ? (
        <ExistingListings
            existing={draftQuery.data.existing}
            params={props.params}
            serverUrl={props.serverUrl}
            claimId={props.claimId}
            onContinued={props.onContinued}
        />
    ) : (
        <ListingPublisher
            draft={draftQuery.data}
            params={props.params}
            serverUrl={props.serverUrl}
            pending={readPendingValues(pending, draftQuery.data.website)}
            autoPublish={props.continuePublish}
            onSavePending={(values) => {
                setPending({ savedAt: Date.now(), values });
            }}
            onPublished={() => {
                setPending(undefined);
            }}
            onContinued={props.onContinued}
        />
    );
};
