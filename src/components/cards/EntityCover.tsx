import * as React from "react";

import { Link } from "react-router-dom";

import { Avatar, Flex, Image } from "antd";

type EntityCoverProps = {
    to: string;
    /** The item's own photo; empty when it has none. */
    src: string;
    /** Shown small on a tinted panel when there is no photo, e.g. the company logo. */
    fallbackSrc: string;
    name: string;
};

/** The picture across the top of a product card. Every product card gets one, so cards in a row match. */
export const EntityCover: React.FunctionComponent<EntityCoverProps> = (props) => (
    <Link to={props.to} tabIndex={-1} aria-hidden className="EntityCover">
        {props.src ? (
            <Image src={props.src} alt={props.name} preview={false} className="EntityCover__image" />
        ) : (
            <Flex align="center" justify="center" className="EntityCover__placeholder">
                <Avatar shape="square" size={72} src={props.fallbackSrc || undefined} className="EntityThumb__avatar">
                    {props.name.charAt(0).toUpperCase()}
                </Avatar>
            </Flex>
        )}
    </Link>
);
