import React from "react";
import { AnalyticsProvider } from "use-analytics";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { mount } from "cypress/react";
import { AnalyticsMutationBridge } from "../../src/components/analytics/AnalyticsMutationBridge";
import { appAnalytics } from "../../src/components/analytics/analytics";
import { ANALYTICS_IDENTITIES_KEY } from "../../src/components/analytics/constants";
import { gqlFetcher } from "../../src/gqlFetcher";
import { CartBySecretDocument } from "../../src/generated/graphql";
import type { CartBySecretQuery, CartBySecretQueryVariables, TrackAnalyticsEventMutationVariables } from "../../src/generated/graphql";

// Events are batched: each one is a `trackAnalyticsEvent` alias with its own `$eN` input variable.
type AnalyticsBatchBody = { variables: Record<string, TrackAnalyticsEventMutationVariables["input"]> };

describe("Source-scoped analytics privacy", { retries: 0 }, () => {
    it("isolates backend identifiers and removes checkout and GraphQL secrets from actual telemetry", () => {
        const first = "https://first-analytics.example";
        const second = "https://second-analytics.example";
        const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
        cy.spy(appAnalytics, "on").as("analyticsSubscriptions");
        const errors = cy.spy(console, "error");
        [first, second].forEach((source, index) => {
            cy.intercept("POST", `${source}/api/graphql`, (request) => {
                if (request.body.query.includes("query CartBySecret")) {
                    request.alias = "privateCartRead";
                    request.reply({ body: { data: { Carts: { totalDocs: 0, docs: [] } } } });
                    return;
                }
                request.alias = `analytics${index}`;
                expect(JSON.stringify(request.body)).not.to.contain("private-");
                const analytics = { distinctId: `visitor-${index}`, sessionId: `session-${index}` };
                request.reply({ body: { data: Object.fromEntries(
                    Object.keys(request.body.variables).map((alias) => [alias, { analytics }]),
                ) } });
            });
        });
        mount(
            <QueryClientProvider client={client}>
                <AnalyticsProvider instance={appAnalytics}>
                    <AnalyticsMutationBridge />
                </AnalyticsProvider>
            </QueryClientProvider>,
        );
        cy.get("@analyticsSubscriptions").should("have.been.calledWith", "page");
        cy.then(async () => {
            await appAnalytics.page({ route: "/order?mcpCheckout=private-capability#private-fragment" }, { targetUrl: first });
        });
        cy.then(() => {
            expect(errors.getCalls().map((call) => call.args.map(String))).to.deep.equal([]);
        });
        cy.wait<AnalyticsBatchBody>("@analytics0").then((request) => {
            expect(request.request.body.variables.e0.route).to.equal("/order");
        });
        cy.window().should((win) => {
            expect(JSON.parse(win.localStorage.getItem(ANALYTICS_IDENTITIES_KEY)!)[first].distinctId).to.equal("visitor-0");
        });

        cy.then(async () => {
            await appAnalytics.page({ route: "/auth/callback?code=private-code" }, { targetUrl: second });
        });
        cy.wait<AnalyticsBatchBody>("@analytics1").then((request) => {
            expect(request.request.body.variables.e0.route).to.equal("/auth/callback");
            expect(request.request.body.variables.e0.distinctId).to.equal(undefined);
            expect(request.request.body.variables.e0.sessionId).to.equal(undefined);
        });
        cy.window().should((win) => {
            expect(JSON.parse(win.localStorage.getItem(ANALYTICS_IDENTITIES_KEY)!)[second].sessionId).to.equal("session-1");
        });

        cy.then(async () => {
            await appAnalytics.page({ route: "/companies" }, { targetUrl: first });
        });
        cy.wait<AnalyticsBatchBody>("@analytics0").then((request) => {
            expect(request.request.body.variables.e0).to.include({ distinctId: "visitor-0", sessionId: "session-0" });
        });
        cy.then(async () => {
            await gqlFetcher<CartBySecretQuery, CartBySecretQueryVariables>(
                CartBySecretDocument, { secret: "private-cart-secret" }, undefined, first,
            )();
        });
        cy.wait<AnalyticsBatchBody>("@analytics0").then((request) => {
            expect(request.request.body.variables.e0.type).to.equal("graphql.query");
            expect(JSON.stringify(request.request.body)).not.to.contain("private-cart-secret");
        });
    });

    it("sends queued events at once with keepalive when the page closes, so short visits are still counted", () => {
        const source = "https://exit-analytics.example";
        const identity = { distinctId: "visitor-exit", sessionId: "session-exit" };
        let fetchSpy: Cypress.Agent<sinon.SinonSpy>;
        cy.intercept("POST", `${source}/api/graphql`, (request) => {
            request.alias = "exitBatch";
            request.reply({ body: { data: Object.fromEntries(
                Object.keys(request.body.variables).map((alias) => [alias, { analytics: identity }]),
            ) } });
        });
        cy.spy(appAnalytics, "on").as("analyticsSubscriptions");
        cy.window().then((win) => {
            win.localStorage.setItem(ANALYTICS_IDENTITIES_KEY, JSON.stringify({ [source]: identity }));
            fetchSpy = cy.spy(win, "fetch");
        });
        mount(
            <QueryClientProvider client={new QueryClient()}>
                <AnalyticsProvider instance={appAnalytics}>
                    <AnalyticsMutationBridge />
                </AnalyticsProvider>
            </QueryClientProvider>,
        );
        cy.get("@analyticsSubscriptions").should("have.been.calledWith", "track");
        cy.window().then(async (win) => {
            await appAnalytics.page({ route: "/companies" }, { targetUrl: source });
            await appAnalytics.track("graphql.query", { route: "/companies", operationName: "Companies" }, { targetUrl: source });
            // Leaving the page must not wait for the batch timer.
            win.dispatchEvent(new win.Event("pagehide"));
        });
        cy.wrap(null).should(() => {
            const calls = fetchSpy.getCalls().filter((call) => String(call.args[0]) === `${source}/api/graphql`);
            expect(calls).to.have.length(1);
            expect(calls[0].args[1]).to.include({ keepalive: true });
        });
        cy.wait<AnalyticsBatchBody>("@exitBatch").then(({ request }) => {
            expect(Object.keys(request.body.variables)).to.deep.equal(["e0", "e1"]);
            expect(request.body.variables.e0).to.include({ type: "pageview", route: "/companies", distinctId: "visitor-exit" });
            expect(request.body.variables.e1).to.include({ type: "graphql.query", route: "/companies", sessionId: "session-exit" });
        });
    });
});
