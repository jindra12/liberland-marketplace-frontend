import * as React from "react";

import { UsergroupAddOutlined } from "@ant-design/icons";
import { Typography } from "antd";

import type { IdentityTagItem } from "../../types";
import { IdentityTagLink } from "../shared/IdentityTagLink";

type EntityCardMetaProps = {
    price?: string | null;
    identity?: IdentityTagItem | null;
    serverURL?: string | null;
};

/** Price and tribe, shown on one row with the like button. */
export const EntityCardMeta: React.FunctionComponent<EntityCardMetaProps> = (props) => (
    <>
        {props.price && <Typography.Text className="EntityCard__price">{`$${props.price}`}</Typography.Text>}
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
