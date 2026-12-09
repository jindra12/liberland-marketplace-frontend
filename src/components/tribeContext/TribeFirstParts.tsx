import * as React from "react";

import { Button, Divider } from "antd";

import { useLeaveTribe } from "./useLeaveTribe";

/** Separates a tribe's own items from the other tribes' items that follow them. */
export const OtherTribesDivider: React.FunctionComponent = () => (
    <Divider orientation="left" className="TribeFirstList__divider">
        Other tribes
    </Divider>
);

export const ShowAllTribesButton: React.FunctionComponent = () => {
    const leaveTribe = useLeaveTribe();

    return (
        <Button type="link" onClick={leaveTribe} className="TribeFirstList__leave">
            Show all tribes equally
        </Button>
    );
};
