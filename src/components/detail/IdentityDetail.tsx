import * as React from "react";

import { useParams } from "react-router-dom";

import { decodeServerUrlSegment } from "../../routes";

import { IdentityDetailView } from "./identityDetail/IdentityDetailView";

const IdentityDetail: React.FunctionComponent = () => {
    const params = useParams<{ id: string; serverUrl: string }>();

    return <IdentityDetailView tribeId={params.id ?? ""} serverUrl={decodeServerUrlSegment(params.serverUrl ?? "")} />;
};

export default IdentityDetail;
