import * as React from "react";

import { useSearchParams } from "react-router-dom";

import { Flex, Typography } from "antd";

import { useEndpointContext } from "../EndpointContext";

import {
    LIST_BUSINESS_DESCRIPTION,
    LIST_BUSINESS_TITLE,
    LIST_CLAIM_PARAM,
    LIST_CONTINUE_PARAM,
    LIST_CONTINUE_PUBLISH,
} from "./constants";
import { ListingDraftLoader } from "./ListingDraftLoader";
import { buildListSearch, readListParams } from "./utils";
import { WebsiteStep } from "./WebsiteStep";

export const ListBusinessPage: React.FunctionComponent = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const endpoint = useEndpointContext();
    const params = readListParams(searchParams);
    return (
        <Flex vertical gap="middle" className="ListBusiness">
            <Typography.Title level={1}>{LIST_BUSINESS_TITLE}</Typography.Title>
            <Typography.Paragraph>{LIST_BUSINESS_DESCRIPTION}</Typography.Paragraph>
            {params.website ? (
                <ListingDraftLoader
                    params={params}
                    website={params.website}
                    serverUrl={endpoint.authUrl}
                    continuePublish={searchParams.get(LIST_CONTINUE_PARAM) === LIST_CONTINUE_PUBLISH}
                    claimId={searchParams.get(LIST_CLAIM_PARAM)}
                    onContinued={() => {
                        setSearchParams(buildListSearch(params), { replace: true });
                    }}
                />
            ) : (
                <WebsiteStep />
            )}
        </Flex>
    );
};
