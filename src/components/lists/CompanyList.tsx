import * as React from "react";

import { useListPage } from "../../hooks/useListPage";
import { useListCompaniesQuery } from "../hooks";
import { CollectionListSkeleton } from "../LoadingSkeleton/CollectionListSkeleton";
import { useListTribe } from "../tribeContext/useListTribe";

import { CompanyListInternal } from "./CompanyListInternal";
import { TribeFirstCompanyList } from "./TribeFirstLists";

const AllCompaniesList: React.FunctionComponent = () => {
    const { page, setPage } = useListPage();
    const query = useListCompaniesQuery({
        limit: 20,
        page,
    });

    return <CompanyListInternal page={page} query={query} setPage={setPage} />;
};

/** Inside a tribe (`?tribe=`), the tribe's own items come first and the other tribes' follow. */
export const CompanyList: React.FunctionComponent = (props) => {
    const { tribe, isResolving } = useListTribe();

    if (isResolving) {
        return <CollectionListSkeleton />;
    }

    return tribe ? <TribeFirstCompanyList tribe={tribe} /> : <AllCompaniesList {...props} />;
};
