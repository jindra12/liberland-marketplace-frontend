import * as React from "react";

import { useAuth } from "react-oidc-context";

import { LIST_CONTINUE_PARAM, LIST_CONTINUE_PUBLISH } from "./constants";
import { usePublishCompanyListingMutation } from "./hooks";
import { ListingFormLoader } from "./ListingFormLoader";
import { ListingPublished } from "./ListingPublished";
import type { CompanyListingDraft, ListingFormValues, ListParams } from "./types";
import { buildListPath, readListingError, toListingInput } from "./utils";

export interface ListingPublisherProps {
    draft: CompanyListingDraft;
    params: ListParams;
    serverUrl: string;
    pending: ListingFormValues | null;
    autoPublish: boolean;
    onSavePending: (values: ListingFormValues) => void;
    onPublished: () => void;
    onContinued: () => void;
}

/** Publishes as the signed-in owner; a signed-out owner signs in first and the page publishes on return. */
export const ListingPublisher: React.FunctionComponent<ListingPublisherProps> = (props) => {
    const auth = useAuth();
    const publish = usePublishCompanyListingMutation({ onSuccess: props.onPublished });
    const published = publish.data?.publishCompanyListing;

    if (published) {
        return <ListingPublished listing={published} />;
    }
    return (
        <ListingFormLoader
            draft={props.draft}
            params={props.params}
            serverUrl={props.serverUrl}
            pending={props.pending}
            isSignedIn={auth.isAuthenticated}
            loading={publish.isPending}
            error={publish.error ? readListingError(publish.error) : null}
            autoSubmit={props.autoPublish && auth.isAuthenticated && publish.isIdle}
            onAutoSubmitted={props.onContinued}
            onSubmit={async (values) => {
                if (!auth.isAuthenticated) {
                    props.onSavePending(values);
                    await auth.signinRedirect({
                        state: buildListPath(props.params, { [LIST_CONTINUE_PARAM]: LIST_CONTINUE_PUBLISH }),
                    });
                    return;
                }
                publish.mutate({ data: toListingInput(values), url: props.serverUrl });
            }}
        />
    );
};
