import { User } from "oidc-client-ts";

import { EntityGallery } from "../../src/components/shared/EntityGallery";
import { ProductForm } from "../../src/components/publish/ProductForm";
import { buildMockImageNode } from "../support/graphqlMock/imageAssets";
import { MAIN_SERVER_URL } from "../support/component-tests/constants";
import {
    buildTestAuthContext,
    mockOwnedCompaniesByCreatorQuery,
    mountWithProviders,
    screenshotStep,
} from "../support/component-tests/directBasic";

const PRODUCT_ID = "product-gallery";
const uploadImageBase64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/S6cAAAAASUVORK5CYII=";

const existingGallery = [
    { ...buildMockImageNode("gallery-bow", "Bow render"), thumbnailURL: null },
    { ...buildMockImageNode("gallery-stern", "Stern render"), thumbnailURL: null },
];

const buildUploadFile = (fileName: string) => ({
    contents: Cypress.Buffer.from(uploadImageBase64, "base64"),
    fileName,
    mimeType: "image/png",
    lastModified: Date.now(),
});

const assertGalleryOrder = (expected: string[]) =>
    cy.get(".Publish__galleryField .ant-upload-list-item-name").should(($names) => {
        expect($names.toArray().map((name) => name.getAttribute("title"))).to.deep.equal(expected);
    });

describe("entity gallery", () => {
    it("uploads, removes and reorders gallery images when editing a product", () => {
        cy.intercept("POST", `${MAIN_SERVER_URL}/api/media`, (req) => {
            const body = String(req.body);
            const id = body.includes("interior.png") ? "media-interior" : "media-deck";
            req.alias = `upload-${id}`;
            req.reply({ statusCode: 200, body: { doc: { ...buildMockImageNode(id, id), filename: `${id}.png` } } });
        });
        cy.intercept("POST", "**/api/graphql", (req) => {
            const body = req.body as { operationName?: string; query?: string };
            if (body.operationName === "UpdateProduct" || body.query?.includes("UpdateProduct")) {
                req.alias = "updateProduct";
                req.reply({
                    data: {
                        updateProduct: {
                            __typename: "Product",
                            id: PRODUCT_ID,
                            name: "Atlas Test Yacht",
                            _status: "published",
                            cryptoAddresses: null,
                            properties: [],
                            parameters: [],
                            relatedProducts: [],
                            image: null,
                            gallery: [],
                        },
                    },
                });
            }
        });
        mockOwnedCompaniesByCreatorQuery([{ id: "company-harbor-labs", name: "Harbor Labs", isPrivate: false }]);

        mountWithProviders(
            <ProductForm
                mode="edit"
                url={MAIN_SERVER_URL}
                initialValues={{
                    id: PRODUCT_ID,
                    name: "Atlas Test Yacht",
                    priceInUSD: "1000",
                    company: "company-harbor-labs",
                    existingGallery,
                }}
            />,
            {
                auth: buildTestAuthContext({
                    isAuthenticated: true,
                    user: new User({
                        access_token: "mock-access-token",
                        token_type: "Bearer",
                        profile: {
                            sub: "user-nova",
                            iss: `${MAIN_SERVER_URL}/api/auth`,
                            aud: "frontend-app",
                            exp: 2000000000,
                            iat: 1900000000,
                        },
                    }),
                }),
                route: "/publish",
            },
        );
        cy.wait("@ownedCompanies");

        assertGalleryOrder(["Bow render", "Stern render"]);
        cy.get(".Publish__galleryField input[type=file]").selectFile(
            [buildUploadFile("deck.png"), buildUploadFile("interior.png")],
            { force: true },
        );
        assertGalleryOrder(["Bow render", "Stern render", "deck.png", "interior.png"]);

        cy.get(".Publish__galleryField .GalleryUpload__item")
            .first()
            .find('button[title="Remove file"]')
            .click({ force: true });
        assertGalleryOrder(["Stern render", "deck.png", "interior.png"]);

        cy.get(".Publish__galleryField .GalleryUpload__item")
            .last()
            .find('button[aria-label="Move image earlier"]')
            .click();
        assertGalleryOrder(["Stern render", "interior.png", "deck.png"]);
        cy.get(".Publish__galleryField .GalleryUpload__item")
            .first()
            .find('button[aria-label="Move image earlier"]')
            .should("be.disabled");
        screenshotStep("gallery-reordered");

        cy.get(".Publish__form").contains("button", "Publish").click();
        cy.wait("@upload-media-interior");
        cy.wait("@upload-media-deck");
        cy.wait("@updateProduct").then((interception) => {
            expect(interception.request.body.variables.id).to.equal(PRODUCT_ID);
            expect(interception.request.body.variables.data.gallery).to.deep.equal([
                "gallery-stern",
                "media-interior",
                "media-deck",
            ]);
            expect(interception.request.body.variables.data).not.to.have.property("image");
        });
    });

    it("shows gallery thumbnails that open a shared preview", () => {
        mountWithProviders(<EntityGallery gallery={existingGallery} serverURL={MAIN_SERVER_URL} />);

        cy.get(".EntityGallery .EntityGallery__item").should("have.length", 2);
        cy.get('.EntityGallery img[alt="Stern render"]').should("be.visible");
        cy.get(".EntityGallery .EntityGallery__item").eq(1).click();
        cy.get(".ant-image-preview-img").should("be.visible").and("have.attr", "src", existingGallery[1].url);
        cy.get(".ant-image-preview-progress").should("contain.text", "2 / 2");
        cy.get(".ant-image-preview").should("not.have.class", "ant-zoom-appear");
        screenshotStep("gallery-preview", "viewport");
    });
});
