describe("detail page status codes", () => {
    it("answers 404 for a delisted or missing record and 503 only for backend failures", () => {
        cy.task("detailPageStatus").should("equal", true);
    });
});
