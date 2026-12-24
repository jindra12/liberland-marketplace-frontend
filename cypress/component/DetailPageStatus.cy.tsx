describe("detail page status codes", () => {
    it("answers 404 for a delisted or missing record and 503 only for backend failures", () => {
        cy.task("detailPageStatus").should("equal", true);
    });

    it("asks a client that opens very many pages at once to retry, and keeps serving others", () => {
        cy.task("detailPageLimits").should("equal", true);
    });
});
