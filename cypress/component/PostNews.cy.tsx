import { CompanyPostsList } from "../../src/components/lists/CompanyPostsList";
import { routes } from "../../src/routes";
import { MAIN_SERVER_URL } from "../support/component-tests/constants";
import { mountWithProviders, screenshotStep } from "../support/component-tests/direct";
import { posts } from "../support/graphqlMock/fixtures/posts";
import { interceptGraphQLOperation } from "../support/graphqlMock/intercept";

describe("company post news rows", () => {
    [390, 1280].forEach((width) => {
        it(`renders body teasers and source-qualified links without SEO text at ${width}px`, () => {
            cy.viewport(width, 1000);
            interceptGraphQLOperation<{ companyId: string }>("ListPostsByCompany", (request) => {
                expect(request.body.variables.companyId).to.equal(posts[0].company!.id);
                expect(request.body.query).to.match(/title\s+content\s+slug/);
                request.alias = "companyPosts";
                request.reply({
                    data: {
                        Posts: {
                            docs: [
                                {
                                    ...posts[0],
                                    serverURL: MAIN_SERVER_URL,
                                    meta: null,
                                    content:
                                        "Read [documentation][guide] before **upgrading**.\n\n[guide]: https://example.com/guide",
                                },
                                { ...posts[1], serverURL: MAIN_SERVER_URL, heroImage: null },
                            ],
                            totalDocs: 2,
                            page: 1,
                            hasNextPage: false,
                        },
                    },
                });
            });
            mountWithProviders(<CompanyPostsList companyId={posts[0].company!.id} serverUrl={MAIN_SERVER_URL} />);
            cy.wait("@companyPosts");
            cy.get(".PostNews").should("have.length", 2);
            cy.get(".PostNews")
                .first()
                .within(() => {
                    cy.get(".PostNews__excerpt").should("have.text", "Read documentation before upgrading.");
                    cy.get(".PostNews__titleLink").should(
                        "have.attr",
                        "href",
                        routes.posts.detail.getLink({ ...posts[0], serverURL: MAIN_SERVER_URL }),
                    );
                    cy.get(".PostNews__source").should(
                        "have.attr",
                        "href",
                        routes.companies.detail.getLink({ ...posts[0].company!, serverURL: MAIN_SERVER_URL }),
                    );
                    cy.get(".PostNews__thumb").should("be.visible");
                });
            cy.get(".PostNews")
                .last()
                .within(() => {
                    cy.get(".PostNews__excerpt").should("have.text", posts[1].meta!.description);
                    cy.get(".PostNews__thumb").should("not.exist");
                });
            cy.get(".PostNews__like").should(($likes) => {
                const edges = $likes.toArray().map((like) => Math.round(like.getBoundingClientRect().right));
                expect(new Set(edges).size, "like buttons line up with and without a picture").to.equal(1);
            });
            cy.get(".PostList").then(($list) => {
                const listWidth = $list[0].getBoundingClientRect().width;
                cy.get(".PostList .ant-list-item").each(($row) => {
                    expect($row[0].getBoundingClientRect().width, "rows span the list like the carousels").to.be.closeTo(
                        listWidth,
                        1,
                    );
                });
            });
            screenshotStep(`company-news-${width}`, "viewport");
        });
    });
});
