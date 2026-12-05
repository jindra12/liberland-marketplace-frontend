import type { TribeNetworkQuery } from "../../generated/graphql";
import type { UseQueryResult } from "@tanstack/react-query";
import type { MarketAccordionModel } from "../splash/types";

export interface TribeRankedItem<TDoc> {
    distance: number;
    score: number;
    doc: TDoc;
}

export type TribeNetworkTribe = TribeNetworkQuery["TribeNetwork"][number]["tribe"];

export type TribeHome = {
    tribe: TribeNetworkTribe | undefined;
    network: UseQueryResult<TribeNetworkQuery, Error>;
    model: MarketAccordionModel;
};
