import * as React from "react";

import { Typography } from "antd";

import { Identity, ListIdentitiesQuery } from "../../generated/graphql";
import { routes } from "../../routes";
import { toWebHref } from "../../utils/links/utils";
import { useDislikeIdentityMutation, useLikeIdentityMutation } from "../hooks";
import { Markdown } from "../Markdown";
import { getImage } from "../shared/image/utils";

import { EntityThumb } from "./EntityThumb";
import { SplashCard } from "./SplashCard";
import { SplashCardItem } from "./SplashCardItem";
import { SplashShareDetailActionRow } from "./SplashShareDetailActionRow";

type IdentityItem = NonNullable<NonNullable<ListIdentitiesQuery["Identities"]>["docs"]>[number];
type IdentityCardProps = {
    items: IdentityItem[];
    loading?: boolean;
};

export const IdentityCard: React.FunctionComponent<IdentityCardProps> = (props) => {
    const likeMutation = useLikeIdentityMutation();
    const dislikeMutation = useDislikeIdentityMutation();

    return (
        <SplashCard
            className="SplashEntityCard--tribes"
            items={props.items}
            loading={props.loading}
            renderItem={(identity) => {
                const detailPath = routes.tribes.detail.getLink(identity as Identity);

                return (
                    <SplashCardItem
                        id={identity.id}
                        detailPath={detailPath}
                        title={identity.name}
                        avatar={
                            <EntityThumb to={detailPath} src={getImage(identity)} name={identity.name} shape="circle" />
                        }
                        meta={
                            <>
                                {Boolean(identity.itemCount) && (
                                    <Typography.Text type="secondary">{`${identity.itemCount} listings`}</Typography.Text>
                                )}
                                {toWebHref(identity.website) && (
                                    <Typography.Link href={toWebHref(identity.website)} target="_blank" rel="noreferrer">
                                        Website
                                    </Typography.Link>
                                )}
                            </>
                        }
                        liked={identity.hasLiked}
                        likeCount={identity.likeCount}
                        serverURL={identity.serverURL}
                        likeActions={{ likeMutation, dislikeMutation }}
                        actions={
                            <SplashShareDetailActionRow
                                detailPath={detailPath}
                                title={identity.name}
                                text={`Check out ${identity.name} on NSwap.`}
                            />
                        }
                    >
                        {identity.description && (
                            <Markdown className="Markdown--clamp3 EntityList__description">{identity.description}</Markdown>
                        )}
                    </SplashCardItem>
                );
            }}
        />
    );
};
