describe("search across every category", () => {
    it("keeps a tribe's own results apart from other tribes' and reports failed categories", () => {
        cy.task("marketSearchScoped").should("equal", true);
    });

    it("counts the tribe's allies' results as the tribe's own and says which ally each comes through", () => {
        cy.task("marketSearchAllies").should("equal", true);
    });

    it("server-renders homepage and tribe homepage results into HTML, JSON-LD and markdown", () => {
        cy.task("marketSearchPages").should("equal", true);
    });

    it("answers the JSON search linked from llms.txt and refuses bad input", () => {
        cy.task("marketSearchApi").should("equal", true);
    });
});
