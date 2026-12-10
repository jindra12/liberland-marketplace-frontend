import * as React from "react";

import { Link } from "react-router-dom";

import { Flex } from "antd";

import { Company, ListCompaniesByIdentityQuery, ListCompaniesQuery } from "../../generated/graphql";
import { useAccumulatedDocs } from "../../hooks/useAccumulatedDocs";
import { useIdentityFilter } from "../../hooks/useIdentityFilter";
import { routes } from "../../routes";
import { AppList } from "../AppList";
import { EntityCardMeta } from "../cards/EntityCardMeta";
import { EntityThumb } from "../cards/EntityThumb";
import { useDislikeCompanyMutation, useLikeCompanyMutation } from "../hooks";
import { getSourceQualifiedEntityKey } from "../query/utils";
import { ListShareDetailButtons } from "../share/ListShareDetailButtons";
import { CompanyContactLinks } from "../shared/CompanyContactLinks";
import { EntityDescription } from "../shared/EntityDescription";
import { getImage } from "../shared/image/utils";

import type { ListPage, ListQueryState, ListSectionProps } from "./types";

type CompanyListItem = NonNullable<(ListCompaniesQuery | ListCompaniesByIdentityQuery)["Companies"]>["docs"][number];

export interface CompanyListInternalProps extends ListSectionProps {
    query: ListQueryState<{ Companies?: ListPage<CompanyListItem> | null }>;
    setPage: (page: number) => void;
    page: number;
}

export const CompanyListInternal: React.FunctionComponent<CompanyListInternalProps> = (props) => {
    const likeMutation = useLikeCompanyMutation();
    const dislikeMutation = useDislikeCompanyMutation();
    const allItems = useAccumulatedDocs(props.query.data?.Companies?.docs, props.page);
    const { items, hasMore, endMessage, filterNode } = useIdentityFilter({
        allItems,
        hasNextPage: Boolean(props.query.data?.Companies?.hasNextPage),
        getIdentityIds: (company) => [
            ...(company.allowedIdentities?.map((i) => i.id) || []),
            ...(company.identity?.id ? [company.identity.id] : []),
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
            next={() => props.setPage(props.page + 1)}
            refetch={props.query.refetch}
            loading={props.query.isLoading && allItems.length === 0}
            title={props.title ?? "Companies"}
            titleHidden={props.titleHidden}
            filters={props.filters ?? filterNode}
            endMessage={props.endMessage ?? endMessage}
            emptyText={props.emptyText}
            likeActions={{
                likeMutation,
                dislikeMutation,
            }}
            layout="grid"
            itemLink={(company) => routes.companies.detail.getLink(company as Company)}
            renderItem={{
                title: (company) => (
                    <Flex justify="space-between" align="center" wrap>
                        <Link to={routes.companies.detail.getLink(company as Company)}>{company.name}</Link>
                    </Flex>
                ),
                // Website and tribe share one row.
                meta: (company) =>
                    company.website || company.identity?.name ? (
                        <>
                            {company.website && (
                                <CompanyContactLinks
                                    website={company.website}
                                    variant="compact"
                                    className="CompanyList__contacts"
                                />
                            )}
                            <EntityCardMeta identity={company.identity} serverURL={company.serverURL} />
                        </>
                    ) : undefined,
                actions: (company) => (
                    <ListShareDetailButtons
                            detailPath={routes.companies.detail.getLink(company as Company)}
                            title={company.name}
                            text={`Check out ${company.name} on NSwap.`}
                            subscriptionTarget={{
                                collection: "companies",
                                targetID: company.id,
                                serverURL: company.serverURL,
                                isSubscribed: company.isSubscribed,
                            }}
                        />
                ),
                avatar: (company) => (
                    <EntityThumb
                        to={routes.companies.detail.getLink(company as Company)}
                        src={getImage(company)}
                        name={company.name || "Company"}
                    />
                ),
                body: (company) => (
                    <Flex vertical gap={8} className="EntityList__body CompanyList__body">
                        <EntityDescription description={company.description} />
                    </Flex>
                ),
            }}
        />
    );
};
