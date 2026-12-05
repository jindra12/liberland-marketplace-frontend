import type { TribeDistanceInput, TribeNetworkQuery } from "../../generated/graphql";

import type { TribeRankedItem } from "./types";

/** The backend already ranks docs by `score` (stored score plus the tribe-distance bonus); keep that order. */
export const getRankedDocs = <TDoc>(items: TribeRankedItem<TDoc>[] | undefined): TDoc[] =>
    [...(items || [])]
        .sort((left, right) => right.score - left.score || left.distance - right.distance)
        .map((item) => item.doc);

/** The tribe itself is always ranked, even before its network has loaded from its own backend. */
export const getTribeDistances = (
    tribeId: string,
    network: TribeNetworkQuery["TribeNetwork"],
): TribeDistanceInput[] => [
    { id: tribeId, distance: 0 },
    ...network.filter((entry) => entry.distance > 0).map((entry) => ({ id: entry.tribe.id, distance: entry.distance })),
];
