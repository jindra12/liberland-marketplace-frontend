import React from "react";
import { mount } from "cypress/react";
import { AntProvider } from "../../src/components/AntProvider";
import { CompanyContactLinks } from "../../src/components/shared/CompanyContactLinks";
import { PostRepostLink } from "../../src/components/shared/post/PostRepostLink";
import { serializeJsonLd } from "../../src/jsonLd/utils";
import { toWebHref } from "../../src/utils/links/utils";

describe("security boundaries", () => {
    it("enforces per-client request limits and charges RAG quota per backend", () => {
        cy.task("securityRateLimits").should("equal", true);
    });

    it("spends the shared AI search limit only on the default backend", () => {
        cy.task("securitySharedSearches").should("equal", true);
    });

    it("passes only a payment's Solana calls on to the provider and keeps its address", () => {
        cy.task("securitySolanaRpc").should("equal", true);
    });

    it("counts IPv6 clients by their own and by their wider network", () => {
        cy.task("securityNetworkLimits").should("equal", true);
    });

    it("ignores spoofed forwarding headers outside the trusted hosting platform", () => {
        cy.task("securityClientAddress").should("equal", true);
    });
    it("reuses generated detail queries and rejects private destinations before fetching", () => {
        cy.task("securityServerQueries").should("equal", true);
    });
    it("keeps malicious backend metadata inside one inert JSON-LD script", () => {
        const entry = { name: "</script><script>window.compromised=true</script>", description: "A < B" };
        const serialized = serializeJsonLd(entry);
        expect(JSON.parse(serialized)).to.deep.equal(entry);
        cy.document().then((document) => {
            const template = document.createElement("template");
            template.innerHTML = `<script type="application/ld+json">${serialized}</script>`;
            expect(template.content.querySelectorAll("script")).to.have.length(1);
            expect(template.content.querySelector("script")?.textContent).to.equal(serialized);
        });
    });

    it("links listings only to web addresses", () => {
        mount(
            <AntProvider>
                <CompanyContactLinks website="custom-app:open" email="sales@seller.example" />
                <PostRepostLink repost="custom-app:open" />
                <CompanyContactLinks website="https://seller.example/shop" />
                <PostRepostLink repost="https://news.example/story" />
            </AntProvider>,
        );
        cy.get('a[href="mailto:sales@seller.example"]').should("be.visible");
        cy.get('a[href="https://seller.example/shop"]').should("be.visible");
        cy.get('a[href="https://news.example/story"]').should("be.visible");
        cy.get('a[href^="custom-app:"]').should("not.exist");
        cy.wrap(toWebHref("/companies/company/source")).should("equal", "/companies/company/source");
    });

    it("bounds short-lived lookups by age, number and size", () => {
        cy.task("securityShortLivedCache").should("equal", true);
    });

    it("rejects private IPs, mapped IPv6, URL credentials, and non-HTTPS backends", () => {
        cy.task("securityAddresses").should("equal", true);
    });

    it("blocks DNS results containing private addresses before connecting", () => {
        cy.task("securityDns").should("equal", true);
    });

    it("refuses redirects and caps streamed backend responses", () => {
        cy.task("securityResponseLimits").should("equal", true);
    });

    it("only forwards credentials to their original backend", () => {
        cy.task("securityTokenScope").should("equal", true);
    });

    it("bounds discovery and terminates cycles", () => {
        cy.task("securityDiscovery").should("equal", true);
    });

    it("bounds session storage, replaces the least used session, and prunes expired sessions", () => {
        cy.task("securitySessions").should("equal", true);
    });

    it("leaves active requests for others when one client is busy", () => {
        cy.task("securityClientConcurrency").should("equal", true);
    });

    it("caps active requests and safely releases capacity", () => {
        cy.task("securityConcurrency").should("equal", true);
    });
});
