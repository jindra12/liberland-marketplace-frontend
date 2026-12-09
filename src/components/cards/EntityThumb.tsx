import * as React from "react";

import { Link } from "react-router-dom";

import { Avatar } from "antd";

type EntityThumbProps = {
    to: string;
    src: string;
    name: string;
    shape?: "circle" | "square";
};

/** A card's logo or photo; items without an image get their first letter, so every card keeps the same shape. */
export const EntityThumb: React.FunctionComponent<EntityThumbProps> = (props) => (
    <Link to={props.to} tabIndex={-1} aria-hidden className="EntityThumb">
        <Avatar
            shape={props.shape ?? "square"}
            size={56}
            src={props.src || undefined}
            alt={props.name}
            className="EntityThumb__avatar"
        >
            {props.name.charAt(0).toUpperCase()}
        </Avatar>
    </Link>
);
