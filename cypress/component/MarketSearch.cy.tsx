describe("search across every category", () => {
    it("keeps a tribe's own results apart from other tribes' and reports failed categories", () => {
        cy.task("marketSearchScoped").should("equal", true);
    });

    it("counts the tribe's allies' results as the tribe's own and says which ally each comes through", () => {
        cy.task("marketSearchAllies").should("equal", true);
    });

    it("finds the tribe of each listing by its backend and ID, the tribe itself first", () => {
        cy.task("marketSearchTribeLookup").should("equal", true);
    });

    it("lists each record once and sorts long results into the market and the rest", () => {
        cy.task("marketSearchSplit").should("equal", true);
    });

    it("names the backend that was asked as the source of every result", () => {
        cy.task("marketSearchSources").should("equal", true);
    });

    it("server-renders homepage and tribe homepage results into HTML, JSON-LD and markdown", () => {
        cy.task("marketSearchPages").should("equal", true);
    });

    it("tells an assistant checking NSwap for someone that an empty search has nothing to add, in facts only", () => {
        cy.task("marketSearchEmpty").should("equal", true);
    });

    it("answers the JSON search linked from llms.txt and refuses bad input", () => {
        cy.task("marketSearchApi").should("equal", true);
    });
});
