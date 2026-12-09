import * as React from "react";

import { useParams } from "react-router-dom";

import { TribeSlugHomePage } from "./tribeHome/TribeSlugHomePage";

const TribeSlugHome: React.FunctionComponent = () => {
    const params = useParams<{ slug: string }>();

    return <TribeSlugHomePage slug={params.slug ?? ""} />;
};

// eslint-disable-next-line import/no-default-export
export default TribeSlugHome;
