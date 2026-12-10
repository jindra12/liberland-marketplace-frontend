import { TribeContextProvider } from "../../../../src/components/tribeContext/TribeContext";
import { TribeHomePage } from "../../../../src/components/tribeHome/TribeHomePage";
import { MAIN_SERVER_URL } from "../constants";
import { mountWithProviders } from "../direct";
import { companies } from "../../graphqlMock/fixtures/companies";
import { identities } from "../../graphqlMock/fixtures/identities";
import { jobs } from "../../graphqlMock/fixtures/jobs";
import { products } from "../../graphqlMock/fixtures/catalog";
import { posts } from "../../graphqlMock/fixtures/posts";
import { startups } from "../../graphqlMock/fixtures/startups";
import { interceptGraphQLOperation } from "../../graphqlMock/intercept";

const rankedPage = <T,>(docs: T[], page = 1, limit = 7) => ({
    docs: docs.slice((page - 1) * limit, page * limit).map((doc, index) => ({
        doc,
        distance: 0,
        score: 100 - (page - 1) * limit - index,
    })),
    page,
    limit,
    totalDocs: docs.length,
    hasNextPage: page * limit < docs.length,
});

export const mountTribeHomeFixture = (failure?: "network" | "products" | "missing") => {
    const remaining = { network: failure === "network", products: failure === "products" };
    interceptGraphQLOperation<{ tribeId: string }>("TribeNetwork", (request) => {
        request.alias = "tribeNetwork";
        expect(request.url).to.equal(`${MAIN_SERVER_URL}/api/graphql`);
        expect(request.body.variables.tribeId).to.equal(identities[0].id);
        if (remaining.network) {
            remaining.network = false;
            request.reply({ statusCode: 503, body: { errors: [{ message: "Tribe backend unavailable" }] } });
            return;
        }
        request.reply({
            data: {
                TribeNetwork:
                    failure === "missing"
                        ? []
                        : [
                              { tribe: identities[0], distance: 0 },
                              { tribe: identities[1], distance: 1 },
                          ],
            },
        });
    });
    const sections = [
        { operation: "TribeProducts", data: rankedPage([products[0]]) },
        { operation: "TribeCompanies", data: rankedPage([companies[0]]) },
        { operation: "TribeJobs", data: rankedPage([jobs[0]]) },
        { operation: "TribeStartups", data: rankedPage([startups[0]]) },
    ];
    sections.forEach(({ operation, data }) => {
        interceptGraphQLOperation<{ tribes: { id: string; distance: number }[] }>(operation, (request) => {
            request.alias = operation;
            expect(request.url).to.equal(`${MAIN_SERVER_URL}/api/graphql`);
            expect(request.body.variables.tribes).to.deep.equal([
                { id: identities[0].id, distance: 0 },
                { id: identities[1].id, distance: 1 },
            ]);
            if (operation === "TribeProducts" && remaining.products) {
                remaining.products = false;
                request.reply({ statusCode: 503, body: { errors: [{ message: "Products unavailable" }] } });
                return;
            }
            request.reply({ data: { [operation]: data } });
        });
    });
    const tribePosts = Array.from({ length: 22 }, (_, index) => ({
        ...posts[0],
        id: `tribe-post-${index}`,
        title: `Tribe post ${index}`,
        heroImage: null,
    }));
    interceptGraphQLOperation<{ page: number; limit: number }>("TribePosts", (request) => {
        request.alias = `tribePosts${request.body.variables.page}`;
        request.reply({
            data: { TribePosts: rankedPage(tribePosts, request.body.variables.page, request.body.variables.limit) },
        });
    });
    mountWithProviders(
        <TribeContextProvider>
            <TribeHomePage tribeId={identities[0].id} serverUrl={MAIN_SERVER_URL} />
        </TribeContextProvider>,
    );
};

const searchPage = (relationTo: string, docs: object[]) => ({
    Searches: {
        docs: docs.map((value, index) => ({
            id: `search-${relationTo}-${index}`,
            title: `Search ${relationTo} ${index}`,
            priority: 0,
            doc: { relationTo, value },
        })),
        totalDocs: docs.length,
        limit: 20,
        totalPages: 1,
        page: 1,
        hasPrevPage: false,
        hasNextPage: false,
        prevPage: null,
        nextPage: null,
    },
});

/**
 * Every category answers the homepage search. Companies return the ally's match, then this tribe's, then a match from
 * a tribe outside the network.
 */
export const interceptMarketSearch = () => {
    const results: Record<string, { relationTo: string; docs: object[] }> = {
        SearchProducts: { relationTo: "products", docs: [] },
        SearchCompanies: {
            relationTo: "companies",
            docs: [
                { __typename: "Company", ...companies[1] },
                { __typename: "Company", ...companies[0] },
                { __typename: "Company", ...companies[4] },
            ],
        },
        SearchJobs: { relationTo: "jobs", docs: [] },
        SearchStartups: { relationTo: "startups", docs: [] },
        SearchIdentities: { relationTo: "identities", docs: [{ __typename: "Identity", ...identities[0] }] },
        SearchPosts: { relationTo: "posts", docs: [] },
    };
    Object.entries(results).forEach(([operation, result]) => {
        interceptGraphQLOperation<{ searchTerm: string }>(operation, (request) => {
            request.alias = operation;
            request.reply({ data: searchPage(result.relationTo, result.docs) });
        });
    });
};
