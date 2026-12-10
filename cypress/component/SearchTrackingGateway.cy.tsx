describe("agent and API search demand tracking", () => {
    it("records MCP text and semantic searches once per search, under a hashed caller", () => {
        cy.task("searchTrackingMcp").should("equal", true);
    });

    it("still answers the search when recording it fails", () => {
        cy.task("searchTrackingOutage").should("equal", true);
    });

    it("records searches through the public JSON search API", () => {
        cy.task("searchTrackingApi").should("equal", true);
    });

    it("records tribe searches by their text, or the tribe's name when browsing", () => {
        cy.task("searchTrackingTribe").should("equal", true);
    });

    it("records searches pages run on the server, for chatbots that never run the page's JavaScript", () => {
        cy.task("searchTrackingPage").should("equal", true);
    });

    it("counts results across backend answer shapes and tells failure from empty", () => {
        cy.task("searchTrackingCounts").should("equal", true);
    });
});
