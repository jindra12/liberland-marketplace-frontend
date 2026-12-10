import { routes } from "../../src/routes";
import { MAIN_SERVER_URL } from "../support/component-tests/constants";
import { screenshotStep } from "../support/component-tests/direct";
import { interceptMarketSearch, mountTribeHomeFixture } from "../support/component-tests/tribeHome/utils";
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
            cy.get(".TribeHomePage__heroImage img").should("have.attr", "src").and("not.be.empty");
            cy.contains("Browse all marketplace").should("not.exist");
            cy.get('[data-section="products"] .MarketAccordion__browseAll')
                .should("be.visible")
                .and("have.attr", "href")
                .and("match", /^\/products-services\?tribe=/);
            screenshotStep(`tribe-homepage-${width}`, "viewport");
            cy.scrollTo("bottom");
            cy.wait("@tribePosts2");
            cy.contains("Tribe post 21").should("exist");
            cy.get('[data-section^="posts-"] .PostNews__titleLink').should("have.length", 22);
        });
    });

    it("searches the tribe's market, its allies' included, and lists other tribes' results after it", () => {
        interceptMarketSearch();
        mountTribeHomeFixture();
        cy.contains("h1", identities[0].name).should("be.visible");
        cy.get(".SplashPage__hero").children().first().should("have.class", "MarketSearch__bar");
        cy.get(".MarketSearch__bar input").type("a{enter}");
        cy.wait(["@SearchProducts", "@SearchCompanies", "@SearchJobs", "@SearchStartups", "@SearchIdentities", "@SearchPosts"]);
        cy.location("search").should("contain", "q=a");
        cy.contains("h2", `Results in ${identities[0].name} for “a”`).should("be.visible");
        cy.contains(
            ".MarketSearch__market",
            `${identities[0].name}'s market includes its allied tribes ${identities[1].name}.`,
        ).should("be.visible");
        cy.get('[data-section="search-companies"] .SplashEntityCard__itemLink').should("have.length", 2);
        cy.get('[data-section="search-companies"] .SplashEntityCard__itemLink')
            .then(($links) => [...$links].map((link) => link.textContent))
            .should("deep.equal", [companies[1].name, companies[0].name]);
        cy.get('[data-section="search-tribes"]').should("contain.text", identities[0].name);
        cy.get('[data-section="search-products"]').should("not.exist");
        cy.contains('[data-section="search-more"] h2', "More results from other tribes").should("be.visible");
        cy.get('[data-section="search-more-companies"] .SplashEntityCard__itemLink').should("have.length", 1);
        cy.get('[data-section="search-more-companies"] .SplashEntityCard__itemLink').should("have.text", companies[4].name);
        cy.get('[data-section="search-more-tribes"]').should("not.exist");
        cy.get('[data-section="search"]').then(($results) => {
            const ownTop = $results.find('[data-section="search-companies"]')[0].getBoundingClientRect().top;
            const moreTop = $results.find('[data-section="search-more"]')[0].getBoundingClientRect().top;
            expect(moreTop).to.be.greaterThan(ownTop);
        });
        screenshotStep("tribe-homepage-search", "fullPage");
        cy.contains("button", "Clear search").click();
        cy.location("search").should("not.contain", "q=");
        cy.get('[data-section="products"]').should("exist");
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

    it("lists the tribe's products, companies and jobs for readers without JavaScript", () => {
        cy.task("tribeHomeListings").should("equal", true);
    });

    it("lists the whole market, the tribe's allies' listings included, for readers without JavaScript", () => {
        cy.task("tribeHomeMarketListings").should("equal", true);
    });

    it("only displays not found after a successful empty network response", () => {
        mountTribeHomeFixture("missing");
        cy.wait("@tribeNetwork");
        cy.contains("This tribe could not be found.").should("be.visible");
        cy.contains("button", "Retry").should("not.exist");
    });
});
