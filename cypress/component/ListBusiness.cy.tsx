import type { AuthContextProps } from "react-oidc-context";

import { ClaimConfirmPage } from "../../src/components/listBusiness/ClaimConfirmPage";
import { ListBusinessPage } from "../../src/components/listBusiness/ListBusinessPage";
import type { CompanyListingDraft, ExistingCompanyListing } from "../../src/components/listBusiness/types";
import type { CompanyListingInput } from "../../src/generated/graphql";
import { buildDraftCompanyListingResult, buildListMyBusinessPrompt } from "../../src/mcp/listBusiness/utils";
import { SITE_URL } from "../../src/siteUrl";
import { seedAuthorizedProfile } from "../support/component-tests/auth";
import { MAIN_SERVER_URL } from "../support/component-tests/constants";
import { screenshotStep } from "../support/component-tests/direct";
import { buildTestAuthContext, mountWithProviders } from "../support/component-tests/mount";
import { identities } from "../support/graphqlMock/fixtures/identities";
import { interceptGraphQLOperation } from "../support/graphqlMock/intercept";

const WEBSITE = "www.harbor-bakery.test";
const SITE_WEBSITE = "https://www.harbor-bakery.test";
const LISTING_URL = "http://localhost:3000/companies/company-harbor/6874";

const draft = (existing: ExistingCompanyListing[] = []): CompanyListingDraft => ({
    description: "Bread from a wood oven on the harbor, baked every morning since 1998.",
    email: "hello@harbor-bakery.test",
    existing,
    fetched: true,
    imageUrl: null,
    name: "Harbor Bakery",
    phone: null,
    website: SITE_WEBSITE,
});

const interceptDraft = (value: CompanyListingDraft) => {
    cy.intercept("GET", `${MAIN_SERVER_URL}/api/company-listings/draft*`, (request) => {
        expect(request.query.website).to.equal(WEBSITE);
        request.reply(value);
    }).as("draft");
};

const interceptTribes = () => {
    interceptGraphQLOperation<{ limit: number }>("ListIdentities", (request) => {
        request.alias = "ListIdentities";
        request.reply({
            data: {
                Identities: {
                    docs: identities,
                    hasNextPage: false,
                    limit: 100,
                    page: 1,
                    totalDocs: identities.length,
                    totalPages: 1,
                },
            },
        });
    });
};

/** Requests per GraphQL operation, so a test can check that one was never sent. */
type OperationCalls = Record<string, number>;

const countCall = (calls: OperationCalls, operation: string) => {
    calls[operation] = (calls[operation] ?? 0) + 1;
};

const assertCalls = (calls: OperationCalls, operation: string, count: number) => {
    cy.wrap(calls).its(operation).should("equal", count);
};

const interceptPublish = (name: string, calls: OperationCalls) => {
    calls.PublishCompanyListing = 0;
    interceptGraphQLOperation<{ data: CompanyListingInput }>("PublishCompanyListing", (request) => {
        request.alias = "PublishCompanyListing";
        countCall(calls, "PublishCompanyListing");
        request.reply({ data: { publishCompanyListing: { id: "company-harbor", imageError: null, name, url: LISTING_URL } } });
    });
};

const signedIn = (): AuthContextProps => buildTestAuthContext({ isAuthenticated: true });

const seedProfile = (win: Window) => {
    seedAuthorizedProfile(win, MAIN_SERVER_URL);
};

const listRoute = (query: Record<string, string>) => `/list?${new URLSearchParams({ website: WEBSITE, ...query }).toString()}`;

const assertPublished = (name: string, calls: OperationCalls) => {
    cy.contains(".ant-result-title", `${name} is on NSwap`).should("be.visible");
    cy.contains("a", "View your listing").should("have.attr", "href", "/companies/company-harbor/6874");
    assertCalls(calls, "PublishCompanyListing", 1);
};

describe("list a business from its website", () => {
    it("drafts the listing from the website and publishes it as the signed-in owner", () => {
        const calls: OperationCalls = {};
        interceptDraft(draft());
        interceptTribes();
        interceptPublish("Harbor Bakery", calls);
        mountWithProviders(<ListBusinessPage />, {
            auth: signedIn(),
            route: listRoute({ tribe: "Nova Rivers", phone: "+385 1 555 0100" }),
            setup: seedProfile,
        });

        cy.wait(["@draft", "@ListIdentities"]);
        cy.contains(".ant-form-item", "Business name").find("input").should("have.value", "Harbor Bakery");
        cy.contains(".ant-form-item", "Contact email").find("input").should("have.value", "hello@harbor-bakery.test");
        cy.contains(".ant-form-item", "Phone").find("input").should("have.value", "+385 1 555 0100");
        cy.contains(".ant-form-item", "Website").find("input").should("have.value", SITE_WEBSITE).and("be.disabled");
        cy.contains(".ant-form-item", "Tribe").should("contain.text", "Nova Rivers");
        screenshotStep("draft-ready");

        cy.contains("button", "Publish my business").click();
        cy.wait("@PublishCompanyListing").then((interception) => {
            expect(interception.request.headers.authorization).to.equal("Bearer mock-profile-access-token");
            expect(interception.request.body.variables.data).to.deep.equal({
                description: "Bread from a wood oven on the harbor, baked every morning since 1998.",
                email: "hello@harbor-bakery.test",
                identity: "identity-nova",
                imageUrl: null,
                name: "Harbor Bakery",
                phone: "+385 1 555 0100",
                website: SITE_WEBSITE,
            });
        });
        assertPublished("Harbor Bakery", calls);
        screenshotStep("published");
    });

    it("keeps the owner's edits through sign-in and publishes them on return", () => {
        const calls: OperationCalls = {};
        const signinRedirect = cy.stub().as("signinRedirect").resolves();
        interceptDraft(draft());
        interceptTribes();
        interceptPublish("Harbor Bakery & Co", calls);
        mountWithProviders(<ListBusinessPage />, {
            auth: buildTestAuthContext({ signinRedirect }),
            route: listRoute({ tribe: "Nova Rivers" }),
        });

        cy.wait(["@draft", "@ListIdentities"]);
        cy.contains(".ant-form-item", "Business name").find("input").clear().type("Harbor Bakery & Co");
        cy.contains("button", "Sign in and publish").click();
        cy.get("@signinRedirect").should("have.been.calledOnceWith", {
            state: listRoute({ tribe: "Nova Rivers", continue: "publish" }),
        });
        assertCalls(calls, "PublishCompanyListing", 0);

        mountWithProviders(<ListBusinessPage />, {
            auth: signedIn(),
            clearStorage: false,
            route: listRoute({ tribe: "Nova Rivers", continue: "publish" }),
            setup: seedProfile,
        });
        cy.wait("@PublishCompanyListing").then((interception) => {
            expect(interception.request.body.variables.data.name).to.equal("Harbor Bakery & Co");
            expect(interception.request.body.variables.data.identity).to.equal("identity-nova");
        });
        assertPublished("Harbor Bakery & Co", calls);
        cy.location("search").should("equal", `?${new URLSearchParams({ website: WEBSITE, tribe: "Nova Rivers" }).toString()}`);
    });

    it("offers a claim when NSwap already lists the business", () => {
        interceptDraft(
            draft([
                { claimable: true, id: "company-catalogued", name: "Harbor Bakery", url: LISTING_URL },
                {
                    claimable: false,
                    id: "company-owned",
                    name: "Harbor Bakery Annex",
                    url: "http://localhost:3000/companies/company-owned/6874",
                },
            ]),
        );
        interceptGraphQLOperation<{ id: string }>("ClaimCompanyListing", (request) => {
            request.alias = "ClaimCompanyListing";
            expect(request.body.variables.id).to.equal("company-catalogued");
            request.reply({ data: { claimCompanyListing: { sentTo: "hello@harbor-bakery.test", status: "sent" } } });
        });
        mountWithProviders(<ListBusinessPage />, { auth: signedIn(), route: listRoute({}), setup: seedProfile });

        cy.wait("@draft");
        cy.contains("NSwap already lists this business").should("be.visible");
        cy.contains(".ant-list-item", "Harbor Bakery Annex").should(
            "contain.text",
            "Its owner manages this listing. Contact them through it.",
        );
        cy.contains("button", "Publish my business").should("not.exist");
        cy.contains("button", "This is my business").click();
        cy.wait("@ClaimCompanyListing");
        cy.contains(".ant-alert-success", "We emailed hello@harbor-bakery.test").should("be.visible");
        screenshotStep("claim-sent");
    });

    it("lets the business confirm the claim from the emailed link", () => {
        const calls: OperationCalls = { ConfirmCompanyClaim: 0 };
        interceptGraphQLOperation<{ token: string }>("CompanyClaimPreview", (request) => {
            request.alias = "CompanyClaimPreview";
            expect(request.body.variables.token).to.equal("signed-claim-token");
            request.reply({
                data: {
                    CompanyClaimPreview: {
                        claimantEmail: "nova@example.test",
                        claimantName: "Nova Rivers",
                        companyName: "Harbor Bakery",
                        expiresAt: "2026-12-12T12:00:00.000Z",
                        sentTo: "hello@harbor-bakery.test",
                        website: SITE_WEBSITE,
                    },
                },
            });
        });
        interceptGraphQLOperation<{ token: string }>("ConfirmCompanyClaim", (request) => {
            request.alias = "ConfirmCompanyClaim";
            countCall(calls, "ConfirmCompanyClaim");
            expect(request.body.variables.token).to.equal("signed-claim-token");
            request.reply({
                data: { confirmCompanyClaim: { id: "company-harbor", imageError: null, name: "Harbor Bakery", url: LISTING_URL } },
            });
        });
        mountWithProviders(<ClaimConfirmPage />, {
            route: `/list/confirm?${new URLSearchParams({ token: "signed-claim-token", serverUrl: MAIN_SERVER_URL }).toString()}`,
        });

        cy.wait("@CompanyClaimPreview");
        cy.contains("Nova Rivers").should("be.visible");
        cy.contains("NSwap sent this request to hello@harbor-bakery.test").should("be.visible");
        assertCalls(calls, "ConfirmCompanyClaim", 0);
        screenshotStep("confirm-preview");
        cy.contains("button", "Yes, they manage Harbor Bakery").click();
        cy.wait("@ConfirmCompanyClaim");
        cy.contains(".ant-result-title", "Nova Rivers now manages Harbor Bakery on NSwap").should("be.visible");
        cy.contains("a", "View the listing").should("have.attr", "href", "/companies/company-harbor/6874");
    });

    it("refuses a confirmation link for a server the site does not know", () => {
        const calls: OperationCalls = { CompanyClaimPreview: 0 };
        interceptGraphQLOperation<{ token: string }>("CompanyClaimPreview", () => {
            countCall(calls, "CompanyClaimPreview");
        });
        mountWithProviders(<ClaimConfirmPage />, {
            route: `/list/confirm?${new URLSearchParams({ token: "signed-claim-token", serverUrl: "https://evil.example" }).toString()}`,
        });
        cy.contains("This link is incomplete. Open it again from the email.").should("be.visible");
        assertCalls(calls, "CompanyClaimPreview", 0);
    });

    it("gives assistants one link for the owner, and says whether to publish or claim", () => {
        const fresh = buildDraftCompanyListingResult({ website: WEBSITE, tribe: "liberterra" }, []);
        expect(fresh.listUrl).to.equal(`${SITE_URL}/list?website=${WEBSITE}&tribe=liberterra`);
        expect(fresh.nextStep).to.contain("press Publish");
        const listed = buildDraftCompanyListingResult({ website: WEBSITE }, [
            { claimable: true, id: "company-catalogued", name: "Harbor Bakery", url: LISTING_URL },
        ]);
        expect(listed.nextStep).to.contain("This is my business");
        const owned = buildDraftCompanyListingResult({ website: WEBSITE }, [
            { claimable: false, id: "company-owned", name: "Harbor Bakery", url: LISTING_URL },
        ]);
        expect(owned.nextStep).to.contain("under an owner's account");
        expect(buildDraftCompanyListingResult({ website: WEBSITE }, null).nextStep).to.contain(
            "checks whether NSwap already lists",
        );
        expect(buildListMyBusinessPrompt(WEBSITE)).to.contain(`draft_company_listing with website "${WEBSITE}"`);
    });
});
