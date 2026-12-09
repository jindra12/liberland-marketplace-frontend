import * as React from "react";

import { Tag } from "antd";

import { Job, ListJobsQuery } from "../../generated/graphql";
import { routes } from "../../routes";
import { useDislikeJobMutation, useLikeJobMutation } from "../hooks";
import { EntityDescription } from "../shared/EntityDescription";
import { getImage } from "../shared/image/utils";
import { formatEmploymentType, formatSalary } from "../shared/job/utils";

import { EntityCardMeta } from "./EntityCardMeta";
import { EntityThumb } from "./EntityThumb";
import { SplashCard } from "./SplashCard";
import { SplashCardItem } from "./SplashCardItem";
import { SplashShareDetailActionRow } from "./SplashShareDetailActionRow";

type JobItem = NonNullable<NonNullable<ListJobsQuery["Jobs"]>["docs"]>[number];
type JobCardProps = {
    items: JobItem[];
    loading?: boolean;
};

export const JobCard: React.FunctionComponent<JobCardProps> = (props) => {
    const likeMutation = useLikeJobMutation();
    const dislikeMutation = useDislikeJobMutation();

    return (
        <SplashCard
            className="SplashEntityCard--jobs"
            items={props.items}
            loading={props.loading}
            renderItem={(job) => {
                const title = job.title || "Job";
                const employmentType = formatEmploymentType(job.employmentType);
                const salary = formatSalary(job.salaryRange?.min, job.salaryRange?.max, job.salaryRange?.currency);
                const detailPath = routes.jobs.detail.getLink(job as Job);

                return (
                    <SplashCardItem
                        id={job.id}
                        detailPath={detailPath}
                        title={title}
                        avatar={
                            <EntityThumb to={detailPath} src={getImage(job) || getImage(job.company)} name={title} />
                        }
                        meta={
                            <>
                                {salary && <Tag color="gold">{salary}</Tag>}
                                {employmentType && <Tag>{employmentType}</Tag>}
                                <EntityCardMeta identity={job.company?.identity} serverURL={job.serverURL} />
                            </>
                        }
                        liked={job.hasLiked}
                        likeCount={job.likeCount}
                        serverURL={job.serverURL}
                        likeActions={{ likeMutation, dislikeMutation }}
                        actions={
                            <SplashShareDetailActionRow
                                detailPath={detailPath}
                                title={title}
                                text={`Check out ${job.title} on NSwap.`}
                            />
                        }
                    >
                        <EntityDescription description={job.description} />
                    </SplashCardItem>
                );
            }}
        />
    );
};
