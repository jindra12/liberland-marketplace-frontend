import * as React from "react";

import { Link } from "react-router-dom";

import { Typography } from "antd";

import { Identity } from "../../generated/graphql";
import { routes } from "../../routes";
import { AppList } from "../AppList";
import { EntityThumb } from "../cards/EntityThumb";
import { Markdown } from "../Markdown";
import { getSourceQualifiedEntityKey } from "../query/utils";
import { ListShareDetailButtons } from "../share/ListShareDetailButtons";
import { getImage } from "../shared/image/utils";

import { useIdentityListModel } from "./useIdentityListModel";

export const IdentityList: React.FunctionComponent = () => {
    const model = useIdentityListModel();

    return (
        <AppList
            rowKey={getSourceQualifiedEntityKey}
            hasMore={Boolean(model.query.data?.Identities?.hasNextPage)}
            items={model.items}
            next={model.loadMore}
            loading={model.query.isLoading}
            refetch={model.query.refetch}
            title="Tribes"
            likeActions={{
                likeMutation: model.likeMutation,
                dislikeMutation: model.dislikeMutation,
            }}
            layout="grid"
            itemLink={(identity) => routes.tribes.detail.getLink(identity as Identity)}
            renderItem={{
                title: (identity) => (
                    <Link to={routes.tribes.detail.getLink(identity as Identity)}>{identity.name}</Link>
                ),
                meta: (identity) =>
                    identity.itemCount ? (
                        <Typography.Text type="secondary">{`${identity.itemCount} listings`}</Typography.Text>
                    ) : null,
                actions: (identity) => (
                    <ListShareDetailButtons
                        detailPath={routes.tribes.detail.getLink(identity as Identity)}
                        title={identity.name}
                        text={`Check out ${identity.name} on NSwap.`}
                        subscriptionTarget={{
                            collection: "identities",
                            targetID: identity.id,
                            serverURL: identity.serverURL,
                            isSubscribed: identity.isSubscribed,
                        }}
                    />
                ),
                avatar: (identity) => (
                    <EntityThumb
                        to={routes.tribes.detail.getLink(identity as Identity)}
                        src={getImage(identity)}
                        name={identity.name}
                        shape="circle"
                    />
                ),
                description: (identity) => (
                    <Markdown className="Markdown--clamp2 EntityList__description">{identity.description}</Markdown>
                ),
            }}
        />
    );
};
