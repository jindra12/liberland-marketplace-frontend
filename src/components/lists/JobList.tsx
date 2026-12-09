import * as React from "react";

import { useListPage } from "../../hooks/useListPage";
import { useListJobsQuery } from "../hooks";
import { CollectionListSkeleton } from "../LoadingSkeleton/CollectionListSkeleton";
import { useListTribe } from "../tribeContext/useListTribe";

import { JobListInternal } from "./JobListInternal";
import { TribeFirstJobList } from "./TribeFirstLists";

export interface JobListProps {
    limited?: boolean;
}

const AllJobsList: React.FunctionComponent<JobListProps> = (props) => {
    const { page, setPage } = useListPage();
    const query = useListJobsQuery({
        limit: 20,
        page,
    });

    return <JobListInternal page={page} query={query} setPage={setPage} limited={props.limited} />;
};

/** Inside a tribe (`?tribe=`), the tribe's own items come first and the other tribes' follow. */
export const JobList: React.FunctionComponent<JobListProps> = (props) => {
    const { tribe, isResolving } = useListTribe();

    if (isResolving) {
        return <CollectionListSkeleton />;
    }

    return tribe ? <TribeFirstJobList tribe={tribe} /> : <AllJobsList {...props} />;
};
