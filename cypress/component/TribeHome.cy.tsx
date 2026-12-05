import { routes } from "../../src/routes";
import { MAIN_SERVER_URL } from "../support/component-tests/constants";
import { screenshotStep } from "../support/component-tests/direct";
import { mountTribeHomeFixture } from "../support/component-tests/tribeHome/utils";
import { companies } from "../support/graphqlMock/fixtures/companies";
import { identities } from "../support/graphqlMock/fixtures/identities";
import { products } from "../support/graphqlMock/fixtures/catalog";

describe("tribe homepage", () => {
    [390, 1280].forEach((width) => {
        it(`shows ranked content and source-qualified links at ${width}px`, () => {
            cy.viewport(width, 1100);
            mountTribeHomeFixture();
            cy.wait(["@TribeProducts", "@TribeCompanies", "@tribePosts1"]);
            cy.contains("h1", identities[0].name).should("be.visible");
            cy.get('[data-section="products"] a')
                .filter(
                    `[href="${routes.productsServices.detail.getLink({ ...products[0], serverURL: MAIN_SERVER_URL })}"]`,
                )
                .should("exist");
            cy.get('[data-section="companies"] a')
                .filter(`[href="${routes.companies.detail.getLink({ ...companies[0], serverURL: MAIN_SERVER_URL })}"]`)
                .should("exist");
            cy.contains("a", "Tribe details").should(
                "have.attr",
                "href",
                routes.tribes.detail.getLink({ ...identities[0], serverURL: MAIN_SERVER_URL }),
            );
            cy.contains("Browse all marketplace products").should("be.visible");
            screenshotStep(`tribe-homepage-${width}`, "viewport");
            cy.scrollTo("bottom");
            cy.wait("@tribePosts2");
            cy.contains("Tribe post 21").should("exist");
            cy.get('[data-section^="posts-"] .PostNews__titleLink').should("have.length", 22);
        });
    });

    it("reports a network failure and loads the tribe when retried", () => {
        mountTribeHomeFixture("network");
        cy.wait("@tribeNetwork");
        cy.contains("button", "Retry").should("be.visible");
        cy.contains("This tribe could not be found").should("not.exist");
        cy.contains("button", "Retry").click();
        cy.wait("@tribeNetwork");
        cy.contains("h1", identities[0].name).should("be.visible");
    });

    it("keeps a failed section visible and retries it without losing other sections", () => {
        mountTribeHomeFixture("products");
        cy.wait("@TribeProducts");
        cy.get('[data-section="products"]').within(() => {
            cy.contains("Could not load products.").should("be.visible");
            cy.contains("button", "Retry").click();
            cy.wait("@TribeProducts");
            cy.contains(products[0].name!).should("be.visible");
            cy.contains("Could not load products.").should("not.exist");
        });
        cy.get('[data-section="companies"]').should("contain.text", companies[0].name);
    });

    it("only displays not found after a successful empty network response", () => {
        mountTribeHomeFixture("missing");
        cy.wait("@tribeNetwork");
        cy.contains("This tribe could not be found on its marketplace.").should("be.visible");
        cy.contains("button", "Retry").should("not.exist");
    });
});
