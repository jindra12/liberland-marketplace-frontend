import * as React from "react";

import { useListPage } from "../../hooks/useListPage";
import { useListStartupsQuery } from "../hooks";
import { CollectionListSkeleton } from "../LoadingSkeleton/CollectionListSkeleton";
import { useListTribe } from "../tribeContext/useListTribe";

import { StartupListInternal } from "./StartupListInternal";
import { TribeFirstStartupList } from "./TribeFirstLists";

const AllStartupsList: React.FunctionComponent = () => {
    const { page, setPage } = useListPage();
    const query = useListStartupsQuery({
        limit: 20,
        page,
    });

    return <StartupListInternal page={page} query={query} setPage={setPage} />;
};

/** Inside a tribe (`?tribe=`), the tribe's own items come first and the other tribes' follow. */
export const StartupList: React.FunctionComponent = (props) => {
    const { tribe, isResolving } = useListTribe();

    if (isResolving) {
        return <CollectionListSkeleton />;
    }

    return tribe ? <TribeFirstStartupList tribe={tribe} /> : <AllStartupsList {...props} />;
};
