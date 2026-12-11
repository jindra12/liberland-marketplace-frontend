import * as React from "react";

import { Skeleton } from "antd";

import { useListIdentitiesQuery } from "../hooks";

import { ListingForm } from "./ListingForm";
import type { CompanyListingDraft, ListingFormValues, ListParams } from "./types";

export interface ListingFormLoaderProps {
    draft: CompanyListingDraft;
    params: ListParams;
    serverUrl: string;
    pending: ListingFormValues | null;
    isSignedIn: boolean;
    loading: boolean;
    error: string | null;
    autoSubmit: boolean;
    onAutoSubmitted: () => void;
    onSubmit: (values: ListingFormValues) => Promise<void>;
}

/** Loads the tribes first, so the form starts with the tribe the link names already chosen. */
export const ListingFormLoader: React.FunctionComponent<ListingFormLoaderProps> = (props) => {
    const identitiesQuery = useListIdentitiesQuery({ limit: 100, url: props.serverUrl });
    if (identitiesQuery.isLoading) {
        return <Skeleton active paragraph={{ rows: 6 }} />;
    }
    return (
        <ListingForm
            {...props}
            tribes={(identitiesQuery.data?.Identities?.docs ?? []).map((identity) => ({
                id: identity.id,
                name: identity.name,
                slug: identity.slug,
            }))}
        />
    );
};
