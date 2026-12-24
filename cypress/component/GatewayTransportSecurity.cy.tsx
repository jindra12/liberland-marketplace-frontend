describe("Gateway transport and write authorization", { retries: 0 }, () => {
    it("bounds concurrent backend traffic from one federated tool call", () => {
        cy.task("gatewayBoundsConcurrentFanout").should("equal", true);
    });
    it("answers one request while another one waits for a slow backend", () => {
        cy.task("gatewayRequestsRunIndependently").should("equal", true);
    });
    it("streams a live HTTP response without waiting for the peer to close", () => {
        cy.task("gatewayStreamsHeadersWithoutBuffering").should("equal", true);
    });
    it("refreshes expired credentials through a real SDK HTTP connection", () => {
        cy.task("gatewayHttpRefreshesExpiredCredentials").should("equal", true);
    });
    it("successfully refreshes the same SDK client when HTTP actually challenges its expired token", () => {
        cy.task("gatewayHttpRefreshesExpiredCredentials", true).should("equal", true);
    });
    it("frees the place of a request whose client left during the login check", () => {
        cy.task("gatewayFreesAbandonedRequests").should("equal", true);
    });
    it("reads a request's body before the request takes a place", () => {
        cy.task("gatewayReadsBodiesBeforeTakingPlaces").should("equal", true);
    });
    it("answers small batches and counts each of their messages", () => {
        cy.task("gatewayCountsBatchedMessages").should("equal", true);
    });
    it("limits how much backend text one request collects", () => {
        cy.task("gatewayLimitsCollectedAnswers").should("equal", true);
    });
    it("rejects anonymous and cross-source writes while allowing the authenticated owning source", () => {
        cy.task("gatewayWritesRemainSourceAuthorized").should("equal", true);
    });
});
