import * as React from "react";

import { Link } from "react-router-dom";

import { Tag } from "antd";

import { routes } from "../../routes";

import { useTribeContext } from "./TribeContext";
import { useLeaveTribe } from "./useLeaveTribe";

type TribeScopeTagProps = {
    className?: string;
};

/** Shows which tribe the visitor is browsing within; closing it leaves the tribe. */
export const TribeScopeTag: React.FunctionComponent<TribeScopeTagProps> = (props) => {
    const { activeTribe } = useTribeContext();
    const leaveTribe = useLeaveTribe();

    if (!activeTribe) {
        return null;
    }

    return (
        <Tag
            closable
            color="processing"
            className={`TribeScopeTag${props.className ? ` ${props.className}` : ""}`}
            closeIcon
            onClose={(event) => {
                event.preventDefault();
                leaveTribe();
            }}
            aria-label={`Browsing within ${activeTribe.name}`}
        >
            <Link to={routes.tribes.home.getLink(activeTribe)} className="TribeScopeTag__link">
                {activeTribe.name}
            </Link>
        </Tag>
    );
};
