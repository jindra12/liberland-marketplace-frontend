import { buildIdentityPageMetadata, fetchIdentityRelatedMetadata } from "../../../../detailMetadata/identity";
import { ensureSiteSuffix } from "../../../../detailMetadata/shared";
import { DetailPage } from "../../../../detailPage";
import { createDetailPageProps } from "../../../../server/detailPage";
import { fetchListedTribe } from "../../../../server/tribeSearch/utils";

const getServerSideProps = createDetailPageProps({
    fetcher: fetchListedTribe,
    buildVariables: (params) => {
        if (!params.id) {
            return null;
        }

        return {
            id: params.id,
        };
    },
    selectEntity: (data) => data.Identity,
    fetchAdditionalData: fetchIdentityRelatedMetadata,
    buildMetadata: (identity, canonicalPath, related) => ({
        ...buildIdentityPageMetadata(identity, canonicalPath, related),
        title: ensureSiteSuffix(`${identity.name} marketplace`),
    }),
    buildCanonicalPath: (params, encodedServerUrl) => `/tribes/${params.id ?? ""}/${encodedServerUrl}/home`,
});

export { getServerSideProps };

export default DetailPage;
