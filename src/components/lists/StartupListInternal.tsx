import * as React from "react";

import { Link } from "react-router-dom";

import { RocketOutlined } from "@ant-design/icons";
import { Flex, Tag } from "antd";

import { ListStartupsByIdentityQuery, ListStartupsQuery, Startup } from "../../generated/graphql";
import { useAccumulatedDocs } from "../../hooks/useAccumulatedDocs";
import { useIdentityFilter } from "../../hooks/useIdentityFilter";
import { routes } from "../../routes";
import { formatStageLabel, formatResourceLabel } from "../../startupUtils";
import { AppList } from "../AppList";
import { EntityCardMeta } from "../cards/EntityCardMeta";
import { EntityThumb } from "../cards/EntityThumb";
import { useDislikeVentureMutation, useLikeVentureMutation } from "../hooks";
import { Markdown } from "../Markdown";
import { getSourceQualifiedEntityKey } from "../query/utils";
import { ListShareDetailButtons } from "../share/ListShareDetailButtons";
import { getImage } from "../shared/image/utils";

import { StartupInvolvementButton } from "./StartupInvolvementButton";
import type { ListPage, ListQueryState, ListSectionProps } from "./types";

type StartupListItem = NonNullable<(ListStartupsQuery | ListStartupsByIdentityQuery)["Startups"]>["docs"][number];

export interface StartupListInternalProps extends ListSectionProps {
    query: ListQueryState<{ Startups?: ListPage<StartupListItem> | null }>;
    setPage: (page: number) => void;
    page: number;
}
export const StartupListInternal: React.FunctionComponent<StartupListInternalProps> = (props) => {
    const likeMutation = useLikeVentureMutation();
    const dislikeMutation = useDislikeVentureMutation();
    const allItems = useAccumulatedDocs(props.query.data?.Startups?.docs, props.page);
    const { items, hasMore, endMessage, filterNode } = useIdentityFilter({
        allItems,
        hasNextPage: Boolean(props.query.data?.Startups?.hasNextPage),
        getIdentityIds: (startup) => {
            const id = startup.identity?.id;
            return id ? [id] : [];
        },
        isLoading: props.query.isLoading,
        isFetching: props.query.isFetching,
        page: props.page,
        setPage: props.setPage,
    });
    return (
        <AppList
            rowKey={getSourceQualifiedEntityKey}
            loadedCount={allItems.length}
            fetching={props.query.isFetching}
            hasMore={hasMore}
            items={items}
            next={() => props.setPage(props.page + 1)}
            refetch={props.query.refetch}
            title={props.title ?? "Ventures"}
            titleHidden={props.titleHidden}
            filters={props.filters ?? filterNode}
            endMessage={props.endMessage ?? endMessage}
            emptyText={props.emptyText}
            likeActions={{
                likeMutation,
                dislikeMutation,
            }}
            layout="grid"
            itemLink={(startup) => routes.ventures.detail.getLink(startup as Startup)}
            renderItem={{
                title: (startup) => (
                    <Link to={routes.ventures.detail.getLink(startup as Startup)}>{startup.title}</Link>
                ),
                meta: (startup) => (
                    <>
                        <Tag color="blue" icon={<RocketOutlined />}>
                            {formatStageLabel(startup.stage)}
                        </Tag>
                        <EntityCardMeta identity={startup.identity} serverURL={startup.serverURL} />
                    </>
                ),
                actions: (startup) => (
                    <>
                        <ListShareDetailButtons
                            detailPath={routes.ventures.detail.getLink(startup as Startup)}
                            title={startup.title}
                            text={`Check out ${startup.title} on NSwap.`}
                            subscriptionTarget={{
                                collection: "startups",
                                targetID: startup.id,
                                serverURL: startup.serverURL,
                                isSubscribed: startup.isSubscribed,
                            }}
                        />
                        <StartupInvolvementButton startup={startup} />
                    </>
                ),
                avatar: (startup) => (
                    <EntityThumb
                        to={routes.ventures.detail.getLink(startup as Startup)}
                        src={getImage(startup) || getImage(startup.company)}
                        name={startup.title || "Venture"}
                    />
                ),
                description: (startup) => (
                    <Flex gap={4} wrap className="StartupList__meta">
                        {startup.company?.name && <Tag>{startup.company.name}</Tag>}
                        {startup.lookingFor?.map((r) => (
                            <Tag key={r} color="orange">
                                {formatResourceLabel(r)}
                            </Tag>
                        ))}
                    </Flex>
                ),
                body: (startup) => (
                    <Markdown className="Markdown--clamp3 EntityList__description">{startup.description}</Markdown>
                ),
            }}
        />
    );
};
