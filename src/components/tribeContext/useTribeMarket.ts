import type { TribeMarket } from "../../marketSearch/types";
import { buildTribeMarket } from "../../marketSearch/utils";
import { useTribeNetworkQuery } from "../hooks";

import type { ActiveTribe } from "./types";

/**
 * The tribe's market: the tribe and the allies listed on its own backend. Until the allies load, `isLoading` holds;
 * a backend without tribe networks gives a market of the tribe alone, without retrying, so lists never wait on it.
 */
export const useTribeMarket = (
    tribe: ActiveTribe | undefined,
    enabled = true,
): { market: TribeMarket | undefined; isLoading: boolean } => {
    const network = useTribeNetworkQuery(
        { tribeId: tribe?.id ?? "", url: tribe?.serverURL },
        { enabled: enabled && Boolean(tribe), retry: false },
    );
    return {
        market: tribe ? buildTribeMarket(tribe, network.data?.TribeNetwork ?? []) : undefined,
        isLoading: Boolean(tribe) && network.isLoading,
    };
};
