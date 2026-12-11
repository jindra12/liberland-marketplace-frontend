import * as React from "react";

import { Alert, Flex, Result } from "antd";

import { routes } from "../../routes";
import { RouteButton } from "../RouteButton";

import { toSitePath } from "./utils";

export interface ListingPublishedProps {
    listing: { name: string; url: string; imageError?: string | null };
}

export const ListingPublished: React.FunctionComponent<ListingPublishedProps> = (props) => (
    <Flex vertical gap="middle">
        <Result
            status="success"
            title={`${props.listing.name} is on NSwap`}
            subTitle="Your listing is live. Add your products or services next, so people can find and order them."
            extra={[
                <RouteButton key="view" type="primary" to={toSitePath(props.listing.url)}>
                    View your listing
                </RouteButton>,
                <RouteButton key="publish" to={routes.publish.route}>
                    Add a product or service
                </RouteButton>,
            ]}
        />
        {props.listing.imageError && (
            <Alert
                type="warning"
                showIcon
                message="The logo could not be added"
                description={`${props.listing.imageError} You can add one from your listing's Edit page.`}
            />
        )}
    </Flex>
);
