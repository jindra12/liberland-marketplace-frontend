import { Flex } from "antd";
import { Route, Routes } from "react-router-dom";

import { CompanyCard } from "../../src/components/cards/CompanyCard";
import { JobCard } from "../../src/components/cards/JobCard";
import { ProductServiceCard } from "../../src/components/cards/ProductServiceCard";
import CompanyDetail from "../../src/components/detail/CompanyDetail";
import JobDetail from "../../src/components/detail/JobDetail";
import ProductServiceDetail from "../../src/components/detail/ProductServiceDetail";
import { CompanyList } from "../../src/components/lists/CompanyList";
import { JobList } from "../../src/components/lists/JobList";
import { ProductsServicesList } from "../../src/components/lists/ProductServiceList";
import { EntityDescription } from "../../src/components/shared/EntityDescription";
import { COOP_SERVER_URL, detailRoute } from "../support/component-tests/constants";
import { mountWithProviders, screenshotStep } from "../support/component-tests/direct";
import { products } from "../support/graphqlMock/fixtures/catalog";
import { companies } from "../support/graphqlMock/fixtures/companies";
import { jobs } from "../support/graphqlMock/fixtures/jobs";
import { collection } from "../support/graphqlMock/fixtures/shared";
import { interceptGraphQLOperation } from "../support/graphqlMock/intercept";

const cardTribeLink = '.EntityCard__meta a[href^="/tribes/"]';

describe("source-qualified entity links and tribe affiliation", () => {
    beforeEach(() => {
        interceptGraphQLOperation("CompanyById", (request) => {
            request.reply({ data: { Company: companies[0] } });
        }).as("companyRecord");
        interceptGraphQLOperation("JobById", (request) => {
            request.reply({ data: { Job: jobs[0] } });
        });
        interceptGraphQLOperation("ProductById", (request) => {
            request.reply({ data: { Product: products[0] } });
        });
        interceptGraphQLOperation("ListProductsByCompany", (request) => {
            expect(new URL(request.url).origin).to.equal(COOP_SERVER_URL);
            request.reply({
                data: { Products: collection(products.filter((product) => product.company?.id === companies[0].id)) },
            });
        }).as("companyProducts");
        interceptGraphQLOperation("ListJobsByCompany", (request) => {
            request.reply({ data: { Jobs: collection(jobs.filter((job) => job.company?.id === companies[0].id)) } });
        });
    });

    [390, 1200].forEach((width) => {
        [
            { section: "/companies", entity: companies[0], component: <CompanyDetail />, title: companies[0].name },
            { section: "/jobs", entity: jobs[0], component: <JobDetail />, title: jobs[0].title },
            {
                section: "/products-services",
                entity: products[0],
                component: <ProductServiceDetail />,
                title: products[0].name,
            },
        ].forEach((example) => {
            it(`preserves the requested backend and places the tribe below the ${example.section.slice(1)} description at ${width}px`, () => {
                cy.viewport(width, 1000);
                // The app's page container supplies the side gutter that carousel arrows sit in.
                mountWithProviders(
                    <div className="AppLayout__container">
                        <div className="AppLayout__surface">
                            <Routes>
                                <Route path={`${example.section}/:id/:serverUrl`} element={example.component} />
                            </Routes>
                        </div>
                    </div>,
                    { route: detailRoute(example.section, example.entity.id, COOP_SERVER_URL) },
                );
                cy.contains("h1", example.title!).should("be.visible");
                // Share joins an existing row: the product's actions, or beside the header when there are none.
                if (example.section === "/products-services") {
                    cy.get(".EntityDetail > .EntityDetail__actions .ShareMenu__trigger").should("be.visible");
                } else {
                    cy.get(".EntityDetail > .EntityDetail__actions").should("not.exist");
                    cy.get(".EntityDetail__headerRow").should(($row) => {
                        const title = $row.find("h1")[0].getBoundingClientRect();
                        const share = $row.find(".ShareMenu__trigger")[0].getBoundingClientRect();
                        expect(share.left, "Share sits beside the title").to.be.greaterThan(title.left);
                        expect(share.top).to.be.lessThan(title.bottom);
                    });
                }
                cy.get(".EntityDescription")
                    .first()
                    .scrollIntoView()
                    .within(() => {
                        cy.get(".Markdown").should("contain.text", example.entity.description!);
                        cy.get(".EntityDescription__tribe a")
                            .should("contain.text", companies[0].identity!.name!)
                            .and(
                                "have.attr",
                                "href",
                                detailRoute("/tribes", companies[0].identity!.id, COOP_SERVER_URL),
                            );
                        cy.get(".EntityDescription__tribe").should(($tribe) => {
                            const description = $tribe.parent().find(".Markdown")[0].getBoundingClientRect();
                            expect($tribe[0].getBoundingClientRect().top).to.be.at.least(description.bottom);
                        });
                    });
                if (example.section !== "/companies") {
                    cy.get(".ProductDetail__hero, .JobDetail__summary")
                        .contains("a", companies[0].name!)
                        .should("have.attr", "href", detailRoute("/companies", companies[0].id, COOP_SERVER_URL));
                }
                if (example.section === "/products-services") {
                    cy.wait("@companyRecord");
                    cy.wait("@companyProducts");
                    cy.contains("h4", "Related products").should("be.visible");
                    cy.contains(".SplashEntityCard__itemLink", "Sun Panel").should("exist");
                    cy.contains("a", "View company").should(
                        "have.attr",
                        "href",
                        detailRoute("/companies", companies[0].id, COOP_SERVER_URL),
                    );
                }
                if (example.section === "/companies") {
                    cy.wait("@companyProducts");
                    cy.get(".CompanyOverviewListings").contains("Solar Widget").should("be.visible");
                }
                cy.get(
                    'a[href^="/tribes/"], a[href^="/companies/"], a[href^="/products-services/"], a[href^="/jobs/"]',
                ).each(($link) => {
                    expect($link.attr("href")).to.match(
                        new RegExp(`/${Cypress.Buffer.from(COOP_SERVER_URL).toString("hex")}$`),
                    );
                });
                cy.document().then((document) => {
                    expect(document.documentElement.scrollWidth).to.be.at.most(width);
                });
                cy.document().then(async (document) => {
                    await document.fonts.ready;
                });
                cy.get("h1").scrollIntoView();
                screenshotStep(`${example.section.slice(1)}-tribe-${width}`);
            });
        });

        it(`shows descriptions followed by tribe links on all three card families at ${width}px`, () => {
            cy.viewport(width, 1200);
            mountWithProviders(
                <Flex vertical gap={24}>
                    <CompanyCard
                        items={[
                            companies[0],
                            {
                                ...companies[0],
                                id: "company-long",
                                name: "Harbor Labs shipping, design and development collective",
                                description: companies[0].description!.repeat(8),
                            },
                            { ...companies[0], id: "company-no-tribe", identity: null },
                        ]}
                    />
                    <JobCard
                        items={[
                            jobs[0],
                            {
                                ...jobs[0],
                                id: "job-long",
                                title: "Senior shipping and fulfilment operations coordinator",
                                description: jobs[0].description!.repeat(8),
                            },
                            { ...jobs[0], id: "job-no-tribe", company: { ...companies[0], identity: null } },
                        ]}
                    />
                    <ProductServiceCard
                        items={[
                            products[0],
                            {
                                ...products[0],
                                id: "product-long",
                                name: "Solar Widget professional shipping and fulfilment bundle",
                                description: products[0].description!.repeat(8),
                            },
                            { ...products[0], id: "product-no-tribe", company: { ...companies[0], identity: null } },
                        ]}
                    />
                </Flex>,
            );
            cy.get(".SplashEntityCard__itemCard")
                .should("have.length", 9)
                .each(($card) => {
                    const card = $card[0].getBoundingClientRect();
                    const markdown = $card.find(".EntityDescription .Markdown")[0].getBoundingClientRect();
                    expect(markdown.bottom).to.be.at.most(card.bottom);
                    // Cards show the tribe in the meta row under the description, next to the like button.
                    const tribe = $card.find(cardTribeLink)[0];
                    if (tribe) {
                        expect(tribe.getBoundingClientRect().top).to.be.at.least(markdown.bottom);
                        expect(tribe.getBoundingClientRect().bottom).to.be.at.most(card.bottom);
                        expect(tribe.getAttribute("href")).to.equal(detailRoute("/tribes", companies[0].identity!.id));
                    }
                    $card.find(".EntityCard__footer .ant-btn").each((_index, button) => {
                        expect(button.getBoundingClientRect().bottom).to.be.at.most(card.bottom);
                    });
                });
            cy.get(cardTribeLink).should("have.length", 6);
            cy.contains("Not specified").should("not.exist");
            screenshotStep(`entity-cards-tribes-${width}`);
        });
    });

    [
        { label: "companies", component: <CompanyList /> },
        { label: "jobs", component: <JobList /> },
        { label: "products", component: <ProductsServicesList /> },
    ].forEach((example) => {
        it(`keeps the tribe below the description in the ${example.label} listing`, () => {
            cy.viewport(1200, 900);
            mountWithProviders(example.component);
            cy.get(".AppList__gridItem")
                .first()
                .should(($item) => {
                    const description = $item.find(".EntityDescription .Markdown");
                    const tribe = $item.find(cardTribeLink);
                    expect(description.text()).not.to.equal("");
                    expect(tribe.text()).to.contain(companies[0].identity!.name!);
                    expect(tribe.attr("href")).to.equal(detailRoute("/tribes", companies[0].identity!.id));
                    expect(tribe[0].getBoundingClientRect().top).to.be.at.least(
                        description[0].getBoundingClientRect().bottom,
                    );
                });
            if (example.label === "jobs") {
                cy.get(".JobList__body")
                    .first()
                    .contains("a", companies[0].name!)
                    .should("have.attr", "href", detailRoute("/companies", companies[0].id));
            }
        });

        it(`opens a ${example.label} card from anywhere that is not a link or control`, () => {
            cy.viewport(1200, 900);
            mountWithProviders(example.component);
            cy.get(".AppList__gridItem")
                .first()
                .within(() => {
                    // The like button sits in the footer with Details and Share.
                    cy.get(".EntityCard__footer .EntityCard__like button").should("exist");
                    cy.get(".EntityCard__metaRow .EntityCard__like").should("not.exist");
                    if (example.label === "companies") {
                        cy.get(".EntityCard__metaRow").should(($row) => {
                            const website = $row.find(".CompanyContactLinks__value")[0].getBoundingClientRect();
                            const tribe = $row.find(cardTribeLink)[0].getBoundingClientRect();
                            expect(website.bottom, "website and tribe share one row").to.be.greaterThan(tribe.top);
                            expect(tribe.bottom).to.be.greaterThan(website.top);
                        });
                    }
                });
            cy.location("pathname").then((listPath) => {
                cy.get(".AppList__gridItem .EntityCard__footer").first().contains("button", "Share").click();
                cy.location("pathname").should("equal", listPath);
                cy.get("body").type("{esc}");
            });
            cy.get(".AppList__gridItem .ant-list-item-meta-title a")
                .first()
                .invoke("attr", "href")
                .then((href) => {
                    cy.get(".AppList__gridItem .EntityDescription").first().click();
                    cy.location("pathname").should("equal", href);
                });
        });
    });

    it("does not infer an affiliation from access restrictions or create a link without a source", () => {
        mountWithProviders(
            <Flex vertical gap={16}>
                <EntityDescription
                    description={companies[3].description}
                    identity={companies[3].identity}
                    serverURL={COOP_SERVER_URL}
                />
                <EntityDescription
                    description="A known tribe without source information"
                    identity={{ id: "tribe", name: "Known tribe" }}
                />
            </Flex>,
        );
        cy.get(".EntityDescription")
            .first()
            .should("not.contain.text", "Tribe:")
            .and("not.contain.text", companies[3].allowedIdentities![0].name!);
        cy.get(".EntityDescription").last().should("contain.text", "Known tribe");
        cy.get(".EntityDescription a").should("not.exist");
    });
});
