import * as React from "react";

import { useSearchParams } from "react-router-dom";

import { BACKEND_URL } from "../../backendUrl";
import { useIdentityByIdQuery, useIdentityBySlugQuery } from "../hooks";

import { useTribeContext } from "./TribeContext";
import type { ActiveTribe } from "./types";
import { matchesTribeParam, readTribeParam } from "./utils";

type ListTribe = {
    /** The tribe whose items a collection page lists first, once resolved. */
    tribe: ActiveTribe | undefined;
    /** True while a `?tribe=` value is being looked up. */
    isResolving: boolean;
};

const toActiveTribe = (
    doc: { id: string; serverURL?: string | null; slug?: string | null; name: string } | null | undefined,
    serverURL: string,
): ActiveTribe | undefined => (doc ? { id: doc.id, serverURL: doc.serverURL || serverURL, slug: doc.slug, name: doc.name } : undefined);

/** Resolves `?tribe=` on a collection page and enters that tribe, so shared tribe-first links work in a fresh tab. */
export const useListTribe = (): ListTribe => {
    const [searchParams] = useSearchParams();
    const param = readTribeParam(searchParams);
    const { activeTribe, setActiveTribe } = useTribeContext();
    const known = param && activeTribe && matchesTribeParam(activeTribe, param) ? activeTribe : undefined;
    const lookUp = Boolean(param) && !known;
    const bySlug = useIdentityBySlugQuery(
        { slug: param?.value ?? "", url: BACKEND_URL },
        { enabled: lookUp && !param?.serverURL },
    );
    const byId = useIdentityByIdQuery(
        { id: param?.value ?? "", url: param?.serverURL ?? BACKEND_URL },
        { enabled: lookUp && Boolean(param?.serverURL) },
    );
    const resolved =
        known ??
        (param?.serverURL
            ? toActiveTribe(byId.data?.Identity, param.serverURL)
            : toActiveTribe(bySlug.data?.Identities?.docs?.[0], BACKEND_URL));

    React.useEffect(() => {
        if (resolved && !known) {
            setActiveTribe(resolved);
        }
    }, [known, resolved, setActiveTribe]);

    return {
        tribe: resolved,
        isResolving: lookUp && (param?.serverURL ? byId.isLoading : bySlug.isLoading),
    };
};
