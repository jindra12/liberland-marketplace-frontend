import { BACKEND_URL } from "../../src/backendUrl";
import SearchDemand from "../../src/components/SearchDemand/SearchDemand";
import { mountWithProviders } from "../support/component-tests/mount";
import { searchDemandReport } from "../support/searchDemandFixtures";

const reportUrl = `${BACKEND_URL}/api/analytics/search-demand/public?days=*`;

describe("Search demand page", () => {
    it("lists searches that still find nothing, then the most searched, for the chosen period", () => {
        cy.intercept("GET", reportUrl, (request) => {
            request.reply({ ...searchDemandReport, days: Number(new URL(request.url).searchParams.get("days")) });
        }).as("report");
        mountWithProviders(<SearchDemand />, { route: "/search-demand" });
        cy.wait("@report").its("request.url").should("match", /days=30$/);
        cy.contains("Unmatched (2)").should("be.visible");
        cy.contains("tr", "yacht charter").within(() => {
            cy.contains("Nothing").should("be.visible");
            cy.contains("MCP agent, Website").should("be.visible");
            cy.contains("a", "yacht charter").should("have.attr", "href", "/?q=yacht%20charter");
        });
        cy.contains("tr", "goat cheese").should("be.visible");
        cy.contains("1 this period").should("be.visible");
        cy.contains("Most searched (3)").click();
        cy.contains("tr", "coffee").contains("3 listings").should("be.visible");
        cy.contains("tr", "tea").contains("1 listing").should("not.contain", "listings");
        cy.contains("Last 7 days").click();
        cy.wait("@report").its("request.url").should("match", /days=7$/);
    });

    it("says when the report cannot be loaded", () => {
        cy.intercept("GET", reportUrl, { statusCode: 502, body: "Bad gateway" }).as("report");
        mountWithProviders(<SearchDemand />, { route: "/search-demand?days=90" });
        cy.wait("@report").its("request.url").should("match", /days=90$/);
        cy.contains("Search demand could not be loaded (HTTP 502).").should("be.visible");
    });

    it("renders the page on the server for readers without JavaScript", () => {
        cy.task("searchDemandPage").should("equal", true);
    });
});
