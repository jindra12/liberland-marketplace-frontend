import * as React from "react";

import { Typography } from "antd";

import { Company, ListCompaniesQuery } from "../../generated/graphql";
import { routes } from "../../routes";
import { toWebHref } from "../../utils/links/utils";
import { useDislikeCompanyMutation, useLikeCompanyMutation } from "../hooks";
import { EntityDescription } from "../shared/EntityDescription";
import { getImage } from "../shared/image/utils";

import { EntityCardMeta } from "./EntityCardMeta";
import { EntityThumb } from "./EntityThumb";
import { SplashCard } from "./SplashCard";
import { SplashCardItem } from "./SplashCardItem";
import { SplashShareDetailActionRow } from "./SplashShareDetailActionRow";

type CompanyItem = NonNullable<NonNullable<ListCompaniesQuery["Companies"]>["docs"]>[number];
type CompanyCardProps = {
    items: CompanyItem[];
    loading?: boolean;
};

export const CompanyCard: React.FunctionComponent<CompanyCardProps> = (props) => {
    const likeMutation = useLikeCompanyMutation();
    const dislikeMutation = useDislikeCompanyMutation();

    return (
        <SplashCard
            className="SplashEntityCard--companies"
            items={props.items}
            loading={props.loading}
            renderItem={(company) => {
                const name = company.name || "Company";
                const detailPath = routes.companies.detail.getLink(company as Company);

                return (
                    <SplashCardItem
                        id={company.id}
                        detailPath={detailPath}
                        title={name}
                        avatar={<EntityThumb to={detailPath} src={getImage(company)} name={name} />}
                        meta={
                            <>
                                <EntityCardMeta identity={company.identity} serverURL={company.serverURL} />
                                {toWebHref(company.website) && (
                                    <Typography.Link href={toWebHref(company.website)} target="_blank" rel="noreferrer">
                                        Website
                                    </Typography.Link>
                                )}
                            </>
                        }
                        liked={company.hasLiked}
                        likeCount={company.likeCount}
                        serverURL={company.serverURL}
                        likeActions={{ likeMutation, dislikeMutation }}
                        actions={
                            <SplashShareDetailActionRow
                                detailPath={detailPath}
                                title={name}
                                text={`Check out ${company.name} on NSwap.`}
                            />
                        }
                    >
                        <EntityDescription description={company.description} />
                    </SplashCardItem>
                );
            }}
        />
    );
};
