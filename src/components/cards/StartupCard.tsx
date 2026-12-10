import * as React from "react";

import { RocketOutlined } from "@ant-design/icons";
import { Tag } from "antd";

import { ListStartupsQuery, Startup } from "../../generated/graphql";
import { routes } from "../../routes";
import { formatStageLabel } from "../../startupUtils";
import { useDislikeVentureMutation, useLikeVentureMutation } from "../hooks";
import { EntityDescription } from "../shared/EntityDescription";
import { getImage } from "../shared/image/utils";

import { EntityCardMeta } from "./EntityCardMeta";
import { EntityThumb } from "./EntityThumb";
import { SplashCard } from "./SplashCard";
import { SplashCardItem } from "./SplashCardItem";
import { SplashShareDetailActionRow } from "./SplashShareDetailActionRow";

type StartupItem = NonNullable<NonNullable<ListStartupsQuery["Startups"]>["docs"]>[number];
type StartupCardProps = {
    items: StartupItem[];
    loading?: boolean;
};

export const StartupCard: React.FunctionComponent<StartupCardProps> = (props) => {
    const likeMutation = useLikeVentureMutation();
    const dislikeMutation = useDislikeVentureMutation();

    return (
        <SplashCard
            className="SplashEntityCard--ventures"
            items={props.items}
            loading={props.loading}
            renderItem={(startup) => {
                const title = startup.title || "Venture";
                const detailPath = routes.ventures.detail.getLink(startup as Startup);

                return (
                    <SplashCardItem
                        id={startup.id}
                        detailPath={detailPath}
                        title={title}
                        avatar={<EntityThumb to={detailPath} src={getImage(startup)} name={title} />}
                        meta={
                            <>
                                {startup.stage && (
                                    <Tag color="blue" icon={<RocketOutlined />}>
                                        {formatStageLabel(startup.stage)}
                                    </Tag>
                                )}
                                <EntityCardMeta identity={startup.identity} serverURL={startup.serverURL} />
                            </>
                        }
                        liked={startup.hasLiked}
                        likeCount={startup.likeCount}
                        serverURL={startup.serverURL}
                        likeActions={{ likeMutation, dislikeMutation }}
                        actions={
                            <SplashShareDetailActionRow
                                detailPath={detailPath}
                                title={title}
                                text={`Check out ${startup.title} on NSwap.`}
                            />
                        }
                    >
                        <EntityDescription description={startup.description} />
                    </SplashCardItem>
                );
            }}
        />
    );
};
