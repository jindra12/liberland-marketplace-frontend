import * as React from "react";

import { useParams } from "react-router-dom";

import { decodeServerUrlSegment } from "../routes";

import { TribeHomePage } from "./tribeHome/TribeHomePage";

const TribeHome: React.FunctionComponent = () => {
    const params = useParams<{ id: string; serverUrl: string }>();

    return <TribeHomePage tribeId={params.id!} serverUrl={decodeServerUrlSegment(params.serverUrl ?? "")} />;
};

export default TribeHome;
