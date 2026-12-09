import * as React from "react";

import { useHref, useLocation, useNavigate } from "react-router-dom";

import { ArrowLeftOutlined } from "@ant-design/icons";
import { Button } from "antd";

import { useNavigationOrigin } from "../navigationOrigin/NavigationOriginContext";
import { getBackLabel } from "../navigationOrigin/utils";
import { RouteButton } from "../RouteButton";
import { useTribeContext } from "../tribeContext/TribeContext";
import { withTribeScope } from "../tribeContext/utils";

type DetailBackButtonProps = {
    to: string;
    label: string;
};

const BACK_BUTTON_CLASS = "EntityDetail__backLink EntityDetail__backButton";

/** Steps back to the in-app page this detail was opened from (e.g. a tribe homepage); otherwise opens its list. */
export const DetailBackButton: React.FunctionComponent<DetailBackButtonProps> = (props) => {
    const origin = useNavigationOrigin();
    const location = useLocation();
    const navigate = useNavigate();
    const { activeTribe } = useTribeContext();
    const originHref = useHref(origin ? `${origin.pathname}${origin.search}` : props.to);

    if (!origin || origin.pathname === location.pathname) {
        return (
            <RouteButton to={withTribeScope(props.to, activeTribe)} type="link" icon={<ArrowLeftOutlined />} className={BACK_BUTTON_CLASS}>
                {props.label}
            </RouteButton>
        );
    }

    return (
        <Button
            href={originHref}
            type="link"
            icon={<ArrowLeftOutlined />}
            className={BACK_BUTTON_CLASS}
            onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.button !== 0) {
                    return;
                }
                event.preventDefault();
                navigate(-1);
            }}
        >
            {getBackLabel({ origin, listRoute: props.to, listLabel: props.label, tribeName: activeTribe?.name })}
        </Button>
    );
};
