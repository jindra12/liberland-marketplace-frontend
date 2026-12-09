import * as React from "react";

import { Result } from "antd";

import { BACKEND_URL } from "../../backendUrl";
import { routes } from "../../routes";
import { IdentityDetailView } from "../detail/identityDetail/IdentityDetailView";
import { useIdentityBySlugQuery } from "../hooks";
import { Loader } from "../Loader";
import { RouteButton } from "../RouteButton";

import { TribeHomePage } from "./TribeHomePage";
import type { TribeSlugPageKind } from "./types";

type TribeSlugPageProps = {
    slug: string;
    page: TribeSlugPageKind;
};

/**
 * Readable tribe addresses name a tribe on the default backend by its slug:
 * /tribes/liberland is its homepage and /tribes/liberland/detail its profile.
 */
export const TribeSlugPage: React.FunctionComponent<TribeSlugPageProps> = (props) => {
    // Slugs are lowercase; a mistyped capital still finds the tribe, which then redirects to its exact address.
    const query = useIdentityBySlugQuery({ slug: props.slug.toLowerCase(), url: BACKEND_URL });

    return (
        <Loader query={query}>
            {(data) => {
                const tribe = data.Identities?.docs?.[0];

                if (tribe && props.page === "detail") {
                    return <IdentityDetailView tribeId={tribe.id} serverUrl={tribe.serverURL || BACKEND_URL} />;
                }
                return tribe ? (
                    <TribeHomePage tribeId={tribe.id} serverUrl={tribe.serverURL || BACKEND_URL} />
                ) : (
                    <Result
                        status="404"
                        title="Tribe not found"
                        subTitle={`No tribe uses the address "${props.slug}".`}
                        extra={
                            <RouteButton to={routes.tribes.route} type="primary">
                                Browse tribes
                            </RouteButton>
                        }
                    />
                );
            }}
        </Loader>
    );
};
