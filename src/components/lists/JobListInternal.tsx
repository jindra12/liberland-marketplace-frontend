import * as React from "react";

import { Link } from "react-router-dom";

import { Flex } from "antd";

import { Job, ListJobsByCompanyQuery, ListJobsByIdentityQuery, ListJobsQuery } from "../../generated/graphql";
import { useAccumulatedDocs } from "../../hooks/useAccumulatedDocs";
import { useIdentityFilter } from "../../hooks/useIdentityFilter";
import { routes } from "../../routes";
import { AppList } from "../AppList";
import { ApplyButton } from "../ApplyButton";
import { EntityCardMeta } from "../cards/EntityCardMeta";
import { EntityThumb } from "../cards/EntityThumb";
import { useDislikeJobMutation, useLikeJobMutation } from "../hooks";
import { getSourceQualifiedEntityKey } from "../query/utils";
import { ListShareDetailButtons } from "../share/ListShareDetailButtons";
import { EntityDescription } from "../shared/EntityDescription";
import { getImage } from "../shared/image/utils";
import { formatEmploymentType, formatSalary } from "../shared/job/utils";
import { getJobMeta } from "../shared/jobDerived";
import { JobDetailsSummary } from "../shared/JobDetailsSummary";

import type { ListPage, ListQueryState, ListSectionProps } from "./types";

type JobListItem = NonNullable<(ListJobsByCompanyQuery | ListJobsByIdentityQuery | ListJobsQuery)["Jobs"]>["docs"][number];

export interface JobListInternalProps extends ListSectionProps {
    query: ListQueryState<{ Jobs?: ListPage<JobListItem> | null }>;
    setPage: (page: number) => void;
    page: number;
    limited?: boolean;
}

export const JobListInternal: React.FunctionComponent<JobListInternalProps> = (props) => {
    const likeMutation = useLikeJobMutation();
    const dislikeMutation = useDislikeJobMutation();
    const allItems = useAccumulatedDocs(props.query.data?.Jobs?.docs, props.page);
    const { items, hasMore, endMessage, filterNode } = useIdentityFilter({
        allItems,
        hasNextPage: !props.limited && Boolean(props.query.data?.Jobs?.hasNextPage),
        getIdentityIds: (job) => [
            ...(job.allowedIdentities?.map((i) => i.id) || []),
            ...(job.company?.allowedIdentities?.map((i) => i.id) || []),
            ...(job.company?.identity?.id ? [job.company.identity.id] : []),
        ],
        isLoading: props.query.isLoading,
        isFetching: props.query.isFetching,
        page: props.page,
        setPage: props.setPage,
    });

    return (
        <AppList
            rowKey={getSourceQualifiedEntityKey}
            loadedCount={allItems.length}
            fetching={props.query.isFetching}
            hasMore={hasMore}
            items={items}
            title={props.title ?? "Jobs"}
            titleHidden={props.titleHidden}
            next={() => props.setPage(props.page + 1)}
            loading={props.query.isLoading && allItems.length === 0}
            refetch={props.query.refetch}
            filters={props.filters ?? filterNode}
            endMessage={props.endMessage ?? endMessage}
            emptyText={props.emptyText}
            likeActions={{
                likeMutation,
                dislikeMutation,
            }}
            layout="grid"
            itemLink={(job) => routes.jobs.detail.getLink(job as Job)}
            renderItem={{
                title: (job) => (
                    <Flex justify="space-between" align="center" wrap>
                        <Link to={routes.jobs.detail.getLink(job as Job)}>{job.title}</Link>
                    </Flex>
                ),
                avatar: (job) => (
                    <EntityThumb
                        to={routes.jobs.detail.getLink(job as Job)}
                        src={getImage(job) || getImage(job.company)}
                        name={job.title || "Job"}
                    />
                ),
                meta: (job) => <EntityCardMeta identity={job.company?.identity} serverURL={job.serverURL} />,
                body: (job) => {
                    const salary = formatSalary(job.salaryRange?.min, job.salaryRange?.max, job.salaryRange?.currency);
                    const { bounty, positions } = getJobMeta(job);
                    const isInactive = job.isActive === false;
                    const employmentType = formatEmploymentType(job.employmentType);
                    const postedAt = typeof job.postedAt === "string" ? job.postedAt : undefined;

                    return (
                        <div className="EntityList__body JobList__body">
                            <JobDetailsSummary
                                company={job.company}
                                location={job.location}
                                employmentType={employmentType}
                                salary={salary}
                                bounty={bounty}
                                positions={positions}
                                postedAt={postedAt}
                                isInactive={isInactive}
                                showCompanyIcon
                                metaSize={[8, 4]}
                            />
                            <EntityDescription description={job.description} />
                        </div>
                    );
                },
                actions: (job) => (
                    <>
                        <ListShareDetailButtons
                            detailPath={routes.jobs.detail.getLink(job as Job)}
                            title={job.title}
                            text={`Check out ${job.title} on NSwap.`}
                            subscriptionTarget={{
                                collection: "jobs",
                                targetID: job.id,
                                serverURL: job.serverURL,
                                isSubscribed: job.isSubscribed,
                            }}
                        />
                        <ApplyButton url={job.applyUrl} />
                    </>
                ),
            }}
        />
    );
};
