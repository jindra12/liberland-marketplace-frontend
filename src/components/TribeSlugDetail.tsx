import * as React from "react";

import { useParams } from "react-router-dom";

import { TribeSlugPage } from "./tribeHome/TribeSlugPage";

const TribeSlugDetail: React.FunctionComponent = () => {
    const params = useParams<{ slug: string }>();

    return <TribeSlugPage slug={params.slug ?? ""} page="detail" />;
};

// eslint-disable-next-line import/no-default-export
export default TribeSlugDetail;
