import * as React from "react";

import { Link } from "react-router-dom";

import { Card, Flex, Typography } from "antd";

import { Like } from "../shared/Like/Like";

import type { SplashCardItemProps } from "./types";

/**
 * Homepage card: optional photo, title, description, then a fixed row with price/tribe on the left and
 * the like button on the right, then the actions. The like row sits in the same place on every card.
 */
export const SplashCardItem: React.FunctionComponent<SplashCardItemProps> = (props) => (
    <Card
        className="SplashEntityCard__itemCard EntityCard"
        cover={props.cover ? <div className="EntityCard__cover">{props.cover}</div> : undefined}
    >
        <Flex vertical gap={12} className="EntityCard__body">
            <Flex align="start" gap={12} className="SplashEntityCard__itemHeader">
                {props.avatar}
                <Typography.Title level={4} className="SplashEntityCard__itemTitle">
                    <Link to={props.detailPath} className="SplashEntityCard__itemLink">
                        {props.title}
                    </Link>
                </Typography.Title>
            </Flex>
            {props.children}
            <Flex align="center" justify="space-between" gap={8} className="EntityCard__metaRow">
                <Flex align="center" gap={8} wrap className="EntityCard__meta">
                    {props.meta}
                </Flex>
                <Like
                    id={props.id}
                    liked={props.liked}
                    likeCount={props.likeCount ?? 0}
                    serverURL={props.serverURL}
                    likeMutation={props.likeActions.likeMutation}
                    dislikeMutation={props.likeActions.dislikeMutation}
                />
            </Flex>
            <Flex align="center" gap={8} wrap className="EntityCard__footer">
                {props.actions}
            </Flex>
        </Flex>
    </Card>
);
