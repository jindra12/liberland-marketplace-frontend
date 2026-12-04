import type { TribeNetworkQuery } from "../../generated/graphql";

export interface TribeRankedItem<TDoc> {
    distance: number;
    score: number;
    doc: TDoc;
}

export type TribeNetworkTribe = TribeNetworkQuery["TribeNetwork"][number]["tribe"];
