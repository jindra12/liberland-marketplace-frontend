import * as React from "react";

import InfiniteScroll from "react-infinite-scroll-component";
import { useNavigate } from "react-router-dom";

import { Button, Card, Divider, Flex, Grid, List, Spin, Typography } from "antd";
import type { ListProps } from "antd";

import { CollectionListSkeleton } from "./LoadingSkeleton/CollectionListSkeleton";
import { AnimatedIn } from "./shared/AnimatedIn/AnimatedIn";
import { Like } from "./shared/Like/Like";
import type { DislikeMutation, LikeMutation } from "./shared/Like/types";

/** Clicks on these keep their own meaning instead of opening the card's item. */
const CARD_INTERACTIVE_SELECTOR =
    'a, button, input, textarea, select, label, [role="button"], [role="link"], [role="menuitem"], [role="checkbox"]';

interface AppListLikeItem {
    id?: string;
    likeCount?: number | null;
    hasLiked?: boolean | null;
    serverURL?: string | null;
}

export interface AppListProps<TItem> {
    rowKey?: ListProps<TItem>["rowKey"];
    items: TItem[];
    loadedCount?: number;
    renderItem: Partial<
        Record<
            "title" | "extra" | "avatar" | "cover" | "description" | "meta" | "body" | "actions" | "like",
            (item: TItem) => React.ReactNode
        >
    >;
    hasMore: boolean;
    refetch: () => void;
    next: () => void;
    title: React.ReactNode;
    filters?: React.ReactNode;
    emptyText?: React.ReactNode;
    loading?: boolean;
    fetching?: boolean;
    endMessage?: React.ReactNode;
    scrollableTarget?: string;
    titleHidden?: boolean;
    /** "grid" shows each item as a compact card in a responsive grid; the default is a full-width row list. */
    layout?: "grid" | "list";
    /** The item's detail page: a click anywhere on a grid card that is not already a link or control opens it. */
    itemLink?: (item: TItem) => string;
    likeActions?: {
        likeMutation: LikeMutation;
        dislikeMutation: DislikeMutation;
    };
}

export const AppList = <TItem,>(props: AppListProps<TItem>) => {
    const { md } = Grid.useBreakpoint();
    const navigate = useNavigate();

    if (props.loading && props.items.length === 0) {
        return <CollectionListSkeleton />;
    }

    return (
        <InfiniteScroll
            dataLength={props.loadedCount ?? props.items.length}
            next={props.next}
            hasMore={props.hasMore}
            scrollableTarget={props.scrollableTarget}
            loader={
                <Flex justify="center" align="center">
                    <Spin />
                </Flex>
            }
            endMessage={
                props.endMessage ?? (
                    <div>
                        <Divider size="large" />
                        <Typography.Text type="secondary">No more results</Typography.Text>
                    </div>
                )
            }
            scrollThreshold={0.7}
            refreshFunction={props.refetch}
            className="InfinityScroll"
        >
            <List
                itemLayout="vertical"
                className={props.layout === "grid" ? "AppList--grid" : undefined}
                dataSource={props.items}
                rowKey={props.rowKey}
                size="large"
                loading={props.loading}
                header={
                    <Flex justify="space-between" gap="16px" wrap align="center" className="AppList__header">
                        <Flex className="AppList__titleSlot">
                            <Typography.Title
                                level={2}
                                className={`AppList__title${props.titleHidden ? " screen-reader-only" : ""}`}
                            >
                                {props.title}
                            </Typography.Title>
                        </Flex>
                        <Flex justify="flex-end" className="AppList__filters">
                            {props.filters}
                        </Flex>
                    </Flex>
                }
                locale={props.emptyText ? { emptyText: props.emptyText } : undefined}
                renderItem={(item) =>
                    (() => {
                        const likeItem = item as TItem & AppListLikeItem;
                        const like = props.likeActions ? (
                            <Like
                                id={likeItem.id ?? ""}
                                liked={likeItem.hasLiked}
                                likeCount={likeItem.likeCount ?? 0}
                                serverURL={likeItem.serverURL}
                                likeMutation={props.likeActions.likeMutation}
                                dislikeMutation={props.likeActions.dislikeMutation}
                            />
                        ) : undefined;
                        const actions = props.renderItem["actions"]?.(item);
                        const wrappedActions =
                            like || actions ? (
                                <Flex
                                    wrap
                                    justify={md ? "flex-end" : undefined}
                                    align="center"
                                    gap="12px"
                                    className={`AppList__actions${md ? "" : " AppList__actions--stacked"}`}
                                >
                                    {like}
                                    {actions}
                                </Flex>
                            ) : undefined;
                        const cover = props.renderItem["cover"]?.(item);

                        if (props.layout === "grid") {
                            const link = props.itemLink?.(item);
                            const meta = props.renderItem["meta"]?.(item);
                            const openItem = (event: React.MouseEvent<HTMLElement>) => {
                                const target = event.target as HTMLElement;
                                // Menus and dialogs opened from the card render elsewhere in the page; React still
                                // bubbles their clicks here, so only clicks inside the card itself count.
                                if (
                                    !link ||
                                    !event.currentTarget.contains(target) ||
                                    target.closest(CARD_INTERACTIVE_SELECTOR) ||
                                    window.getSelection()?.toString()
                                ) {
                                    return;
                                }
                                if (event.metaKey || event.ctrlKey) {
                                    window.open(link, "_blank", "noopener");
                                    return;
                                }
                                navigate(link);
                            };
                            return (
                                <List.Item className="AppList__gridItem">
                                    <AnimatedIn className="AppList__itemReveal">
                                        <Card
                                            className={`EntityCard${link ? " EntityCard--link" : ""}`}
                                            onClick={link ? openItem : undefined}
                                            cover={cover ? <div className="EntityCard__cover">{cover}</div> : undefined}
                                        >
                                            <Flex vertical gap={12} className="EntityCard__body">
                                                <List.Item.Meta
                                                    title={props.renderItem["title"]?.(item)}
                                                    description={props.renderItem["description"]?.(item)}
                                                    avatar={props.renderItem["avatar"]?.(item)}
                                                />
                                                {props.renderItem["body"]?.(item)}
                                                {meta && (
                                                    <Flex align="center" gap={8} className="EntityCard__metaRow">
                                                        <Flex align="center" gap={8} wrap className="EntityCard__meta">
                                                            {meta}
                                                        </Flex>
                                                    </Flex>
                                                )}
                                                {(actions || like) && (
                                                    <Flex align="center" gap={8} className="EntityCard__footer">
                                                        {actions}
                                                        {like && <div className="EntityCard__like">{like}</div>}
                                                    </Flex>
                                                )}
                                            </Flex>
                                        </Card>
                                    </AnimatedIn>
                                </List.Item>
                            );
                        }

                        const itemContent = (
                            <>
                                {props.renderItem["extra"]?.(item)}
                                <List.Item.Meta
                                    title={props.renderItem["title"]?.(item)}
                                    description={props.renderItem["description"]?.(item)}
                                    avatar={props.renderItem["avatar"]?.(item)}
                                />
                                {props.renderItem["body"]?.(item)}
                                {wrappedActions}
                            </>
                        );

                        if (cover) {
                            return (
                                <List.Item className="AppList__cardItem">
                                    <AnimatedIn className="AppList__itemReveal">
                                        <Card
                                            className="AppList__card"
                                            cover={<div className="AppList__cardCover">{cover}</div>}
                                        >
                                            {itemContent}
                                        </Card>
                                    </AnimatedIn>
                                </List.Item>
                            );
                        }

                        return (
                            <List.Item
                                extra={props.renderItem["extra"]?.(item)}
                                actions={wrappedActions ? [wrappedActions] : undefined}
                            >
                                <AnimatedIn className="AppList__itemReveal">
                                    <List.Item.Meta
                                        title={props.renderItem["title"]?.(item)}
                                        description={props.renderItem["description"]?.(item)}
                                        avatar={props.renderItem["avatar"]?.(item)}
                                    />
                                    {props.renderItem["body"]?.(item)}
                                </AnimatedIn>
                            </List.Item>
                        );
                    })()
                }
            />
            {props.hasMore && (
                <Flex justify="center">
                    <Button loading={props.fetching} disabled={props.fetching} onClick={props.next}>Load more</Button>
                </Flex>
            )}
        </InfiniteScroll>
    );
};
