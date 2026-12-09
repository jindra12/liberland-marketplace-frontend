import { useLocation, useNavigate } from "react-router-dom";

import { useTribeContext } from "./TribeContext";
import { TRIBE_PARAM, TRIBE_SERVER_PARAM } from "./constants";

/** Leaves the active tribe and drops `?tribe=` from the current page, so lists show every tribe again. */
export const useLeaveTribe = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { setActiveTribe } = useTribeContext();

    return () => {
        setActiveTribe(undefined);
        const params = new URLSearchParams(location.search);
        if (!params.has(TRIBE_PARAM)) {
            return;
        }
        params.delete(TRIBE_PARAM);
        params.delete(TRIBE_SERVER_PARAM);
        const search = params.toString();
        navigate({ pathname: location.pathname, search: search ? `?${search}` : "" }, { replace: true });
    };
};
