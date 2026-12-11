import * as React from "react";

import { AimOutlined } from "@ant-design/icons";
import { Button, message } from "antd";

import type { PlaceSelection } from "./types";

type NearMeButtonProps = {
    onLocate: (place: PlaceSelection) => void;
};

/** Searches around the reader's own position, which the browser asks them to share. */
export const NearMeButton: React.FunctionComponent<NearMeButtonProps> = (props) => {
    const [locating, setLocating] = React.useState(false);
    const locate = () => {
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocating(false);
                props.onLocate({
                    name: "Near me",
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                });
            },
            (error) => {
                setLocating(false);
                console.error(error);
                message.error("Your location is not available. Allow location access, or search for a place instead.");
            },
        );
    };

    return (
        <Button icon={<AimOutlined />} loading={locating} onClick={locate}>
            Near me
        </Button>
    );
};
