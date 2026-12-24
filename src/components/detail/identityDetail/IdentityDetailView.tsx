import * as React from "react";

import { Navigate, useLocation } from "react-router-dom";

import { GlobalOutlined, HomeOutlined } from "@ant-design/icons";
import { Avatar, Button, Divider, Flex, Space, Typography } from "antd";

import { Identity } from "../../../generated/graphql";
import { getTribeSlugDetailPath, routes } from "../../../routes";
import { toWebHref } from "../../../utils/links/utils";
import { useIdentityByIdQuery } from "../../hooks";
import { Loader } from "../../Loader";
import { Markdown } from "../../Markdown";
import { RouteButton } from "../../RouteButton";
import { getImage } from "../../shared/image/utils";
import { CommonDetail } from "../CommonDetail";

import { IdentityCompaniesTab } from "./IdentityCompaniesTab";
import { IdentityJobsTab } from "./IdentityJobsTab";
import { IdentityProductsTab } from "./IdentityProductsTab";
import { IdentitySyndicationLink } from "./IdentitySyndicationLink";
import { IdentityVenturesTab } from "./IdentityVenturesTab";

type IdentityDetailViewProps = {
    tribeId: string;
    serverUrl: string;
};

/** A tribe's profile, reached by /tribes/:id/:serverUrl or, for slugged tribes, /tribes/:slug/detail. */
export const IdentityDetailView: React.FunctionComponent<IdentityDetailViewProps> = (props) => {
    const identity = useIdentityByIdQuery({ id: props.tribeId, url: props.serverUrl });
    const location = useLocation();

    return (
        <Loader query={identity}>
            {(data) => {
                const imageSrc = getImage(data.Identity, "square");
                const shareTitle = data.Identity?.name ?? "Tribe";
                const shareText = `Check out ${shareTitle} on NSwap.`;
                const currentServerURL = data.Identity?.serverURL ?? props.serverUrl;
                const slugPath = data.Identity
                    ? getTribeSlugDetailPath({ ...data.Identity, serverURL: currentServerURL })
                    : undefined;
                if (slugPath && location.pathname !== slugPath) {
                    return (
                        <Navigate replace to={{ pathname: slugPath, search: location.search, hash: location.hash }} />
                    );
                }
                return (
                    <CommonDetail
                        className="IdentityDetail"
                        serverURL={currentServerURL}
                        reportPath={routes.tribes.detail.getLink(data.Identity as Identity)}
                        backTo={routes.tribes.route}
                        backLabel="Back to tribes"
                        shareTitle={shareTitle}
                        shareText={shareText}
                        subscriptionTarget={{
                            collection: "identities",
                            targetID: data.Identity?.id ?? props.tribeId,
                            serverURL: currentServerURL,
                            isSubscribed: data.Identity?.isSubscribed,
                        }}
                        header={
                            <Space size={16} align="start" className="EntityDetail__header">
                                {imageSrc && <Avatar shape="circle" size={96} src={imageSrc} />}
                                <div className="EntityDetail__headerBody">
                                    <Typography.Title level={1} className="EntityDetail__title">
                                        {data.Identity?.name}
                                    </Typography.Title>
                                </div>
                            </Space>
                        }
                        beforeShare={
                            <>
                                <Flex vertical gap={12} align="flex-start">
                                    <Flex gap={12} align="center" wrap className="IdentityDetail__links">
                                        <RouteButton
                                            to={routes.tribes.home.getLink({
                                                id: data.Identity?.id ?? props.tribeId,
                                                serverURL: currentServerURL,
                                                slug: data.Identity?.slug,
                                            })}
                                            type="primary"
                                            size="large"
                                            icon={<HomeOutlined />}
                                            className="IdentityDetail__homeLink"
                                        >
                                            Tribe homepage
                                        </RouteButton>
                                        {toWebHref(data.Identity?.website) && (
                                            <Button
                                                size="large"
                                                href={toWebHref(data.Identity?.website)}
                                                target="_blank"
                                                rel="noreferrer"
                                                icon={<GlobalOutlined />}
                                                className="IdentityDetail__website"
                                            >
                                                {data.Identity?.website}
                                            </Button>
                                        )}
                                    </Flex>
                                    <IdentitySyndicationLink serverURL={currentServerURL} />
                                </Flex>
                                {(data.Identity?.website || currentServerURL) && (
                                    <>
                                        <Divider />
                                    </>
                                )}
                                <Markdown>{data.Identity?.description}</Markdown>
                            </>
                        }
                        sections={[
                            {
                                key: "products",
                                label: "Products",
                                children: (
                                    <IdentityProductsTab
                                        identityId={data.Identity?.id ?? props.tribeId}
                                        serverURL={currentServerURL}
                                    />
                                ),
                            },
                            {
                                key: "jobs",
                                label: "Jobs",
                                children: (
                                    <IdentityJobsTab
                                        identityId={data.Identity?.id ?? props.tribeId}
                                        serverURL={currentServerURL}
                                    />
                                ),
                            },
                            {
                                key: "companies",
                                label: "Companies",
                                children: (
                                    <IdentityCompaniesTab
                                        identityId={data.Identity?.id ?? props.tribeId}
                                        serverURL={currentServerURL}
                                    />
                                ),
                            },
                            {
                                key: "ventures",
                                label: "Ventures",
                                children: (
                                    <IdentityVenturesTab
                                        identityId={data.Identity?.id ?? props.tribeId}
                                        serverURL={currentServerURL}
                                    />
                                ),
                            },
                        ]}
                    />
                );
            }}
        </Loader>
    );
};
