import * as React from "react";

import { UsergroupAddOutlined } from "@ant-design/icons";
import { Typography } from "antd";

import type { IdentityTagItem } from "../../types";
import { IdentityTagLink } from "../shared/IdentityTagLink";

type EntityCardMetaProps = {
    price?: string | null;
    /** What the price covers, such as "per night" for a rent. */
    priceSuffix?: string | null;
    identity?: IdentityTagItem | null;
    serverURL?: string | null;
};

/** Price and tribe, shown on one row at the bottom of a card. */
export const EntityCardMeta: React.FunctionComponent<EntityCardMetaProps> = (props) => (
    <>
        {props.price && (
            <Typography.Text className="EntityCard__price">
                {props.priceSuffix ? `$${props.price} ${props.priceSuffix}` : `$${props.price}`}
            </Typography.Text>
        )}
        {props.identity?.name && (
            <IdentityTagLink
                identity={props.identity}
                serverURL={props.serverURL}
                icon={<UsergroupAddOutlined />}
                color="success"
            />
        )}
    </>
);
