import { COOP_SERVER_URL } from "../support/component-tests/constants";
import { mountProfileContent, assertProfileCoopDefaults } from "./profile/shared";

const coopStorageKey = `oidc.user:${COOP_SERVER_URL}/api/auth:${process.env.REACT_APP_OIDC_CLIENT_ID || ""}`;

const submitNewPassword = () => {
    cy.contains(".Profile__card", "Change Password").within(() => {
        cy.get('input[placeholder="Current password"]').type("current-password");
        cy.get('input[placeholder="New password"]').type("next-password");
        cy.get('input[placeholder="Confirm new password"]').type("next-password");
        cy.contains("button", "Change Password").click();
    });
};

describe("profile server switch", () => {
    beforeEach(() => {
        mountProfileContent();
    });

    it("refreshes the form defaults when the selected server changes to COOP", () => {
        cy.get(".Profile__serverCard").should("be.visible").find(".ant-select-selector").should("be.visible").click({ force: true });
        cy.contains(".ant-select-item-option-content", "Co-op (127.0.0.1)").click({ force: true });

        cy.contains(".Profile__serverCard", "Co-op").should("be.visible");
        assertProfileCoopDefaults();
    });

    it("sends a password change with the selected server's own access token, or without one", () => {
        cy.intercept("POST", "**/api/auth/change-password", { body: {} }).as("changePassword");
        cy.window().then((win) => {
            const stored = JSON.parse(win.localStorage.getItem(coopStorageKey) ?? "{}") as object;
            win.localStorage.setItem(coopStorageKey, JSON.stringify({ ...stored, access_token: "coop-access-token" }));
        });
        cy.get(".Profile__serverCard").find(".ant-select-selector").click({ force: true });
        cy.contains(".ant-select-item-option-content", "Co-op (127.0.0.1)").click({ force: true });
        assertProfileCoopDefaults();

        submitNewPassword();
        cy.wait("@changePassword").then(({ request }) => {
            expect(request.url).to.equal(`${COOP_SERVER_URL}/api/auth/change-password`);
            expect(request.headers.authorization).to.equal("Bearer coop-access-token");
            expect(request.body).to.deep.equal({ currentPassword: "current-password", newPassword: "next-password" });
        });
        cy.contains("Password changed").should("be.visible");

        cy.window().then((win) => win.localStorage.removeItem(coopStorageKey));
        submitNewPassword();
        cy.wait("@changePassword").its("request.headers").should("not.have.property", "authorization");
    });
});
