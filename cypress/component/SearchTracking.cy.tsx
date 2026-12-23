import { appAnalytics } from "../../src/components/analytics/analytics";
import { MarketSearchResults } from "../../src/components/splash/MarketSearchResults";
import { ANALYTICS_OPERATION_PREFIX } from "../../src/components/analytics/constants";
import { SearchIdentitiesDocument, SearchProductsDocument } from "../../src/generated/graphql";
import type { TrackAnalyticsEventMutationVariables } from "../../src/generated/graphql";
import { mountWithProviders } from "../support/component-tests/mount";

// Events are batched: each one is a `trackAnalyticsEvent` alias with its own `$eN` input variable.
type GraphQLBody = { query: string; variables: Record<string, TrackAnalyticsEventMutationVariables["input"]> };
type SearchEventRequest = { request: { body: GraphQLBody } };

const getSearchEvents = (body: GraphQLBody) => Object.values(body.variables).filter((input) => input.type === "search");

const searchPage = (docs: object[]) => ({
    Searches: {
        docs,
        totalDocs: docs.length,
        limit: 40,
        totalPages: docs.length ? 1 : 0,
        page: 1,
        hasPrevPage: false,
        hasNextPage: false,
        prevPage: null,
        nextPage: null,
    },
});

const tribeResult = (id: string, name: string) => ({
    id: `search-${id}`,
    title: name,
    priority: 0,
    doc: {
        relationTo: "identities",
        value: {
            __typename: "Identity",
            id,
            isSubscribed: false,
            serverURL: "http://127.0.0.1:3010",
            name,
            description: `${name} tribe`,
            website: null,
            likeCount: 0,
            image: null,
        },
    },
});

/** Every category searches the stub backend; tribes find `tribes`, and products can fail. */
const stubSearchBackend = (tribes: object[], failProducts = false) => {
    cy.intercept("POST", "**/api/graphql", (request) => {
        const body = request.body as GraphQLBody;
        if (body.query.includes(`mutation ${ANALYTICS_OPERATION_PREFIX}`)) {
            if (getSearchEvents(body).length) {
                request.alias = "searchEvent";
            }
            const analytics = { distinctId: "visitor", sessionId: "session" };
            request.reply({
                body: { data: Object.fromEntries(Object.keys(body.variables).map((alias) => [alias, { analytics }])) },
            });
            return;
        }
        if (failProducts && body.query === SearchProductsDocument) {
            request.reply({ body: { errors: [{ message: "Products search is down" }] } });
            return;
        }
        if (body.query.includes("Searches(")) {
            request.reply({ body: { data: searchPage(body.query === SearchIdentitiesDocument ? tribes : []) } });
        }
    });
};

describe("search demand tracking", () => {
    it("records a search once, with its result count, when the results are in", () => {
        stubSearchBackend([tribeResult("coffee-guild", "Coffee Guild"), tribeResult("bean-league", "Bean League")]);
        cy.spy(appAnalytics, "track").as("track");
        mountWithProviders(<MarketSearchResults />, { route: "/?q=Coffee%20Beans" });
        cy.contains("Coffee Guild").should("be.visible");
        cy.wait<GraphQLBody>("@searchEvent").then((event) => {
            expect(getSearchEvents(event.request.body).map((input) => input.metadata)).to.deep.equal([
                { query: "Coffee Beans", source: "web", tool: "market_search", resultCount: 2 },
            ]);
        });
        cy.contains("Bean League").should("be.visible");
        cy.get<SearchEventRequest[]>("@searchEvent.all").should("have.length", 1);
        cy.get("@track").should("have.been.calledWith", "search");
    });

    it("records a search that finds nothing, the demand the marketplace does not meet", () => {
        stubSearchBackend([]);
        mountWithProviders(<MarketSearchResults />, { route: "/?q=submarine%20rental" });
        cy.contains("Nothing matches “submarine rental”.").should("be.visible");
        cy.wait<GraphQLBody>("@searchEvent").then((event) => {
            const [search] = getSearchEvents(event.request.body);
            expect(search.metadata).to.include({ query: "submarine rental", resultCount: 0 });
        });
    });

    it("leaves out the search the page loaded with, which the server recorded", () => {
        stubSearchBackend([tribeResult("coffee-guild", "Coffee Guild")]);
        cy.window().then((win) => {
            const loaded = `${win.location.origin}${win.location.pathname}?q=Coffee%20Beans`;
            cy.stub(win.performance, "getEntriesByType").callThrough().withArgs("navigation").returns([{ name: loaded }]);
        });
        cy.spy(appAnalytics, "track").as("track");
        mountWithProviders(<MarketSearchResults />, { route: "/?q=Coffee%20Beans" });
        cy.contains("Coffee Guild").should("be.visible");
        cy.get("@track").should("not.have.been.calledWith", "search");
    });

    it("does not record a failed search as one that found nothing", () => {
        stubSearchBackend([tribeResult("coffee-guild", "Coffee Guild")], true);
        cy.spy(appAnalytics, "track").as("track");
        mountWithProviders(<MarketSearchResults />, { route: "/?q=coffee" });
        cy.contains("Could not search products / services.").should("be.visible");
        cy.contains("Coffee Guild").should("be.visible");
        // Tracking runs as the settled results render, so by now a recorded search would have been sent.
        cy.get("@track").should("not.have.been.calledWith", "search");
    });
});
