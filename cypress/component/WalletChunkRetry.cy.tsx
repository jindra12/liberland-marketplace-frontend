import * as React from "react";

import { lazyWalletComponent } from "../../src/components/crypto/WalletHost/lazyWalletComponent";
import { screenshotStep } from "../support/component-tests/directBasic";
import { mountWithProviders } from "../support/component-tests/mountBasic";

// Webpack's chunk loader. Every dynamic import() goes through it, and it rejects with a ChunkLoadError when a chunk
// download fails, so wrapping it reproduces a failed download (the dev server's chunks bypass cy.intercept).
declare const __webpack_require__: { e: (chunkId: string | number) => Promise<void> };

const loadChunk = __webpack_require__.e;

const ReadyPanel: React.FunctionComponent = () => <div>Wallet panel ready</div>;

const WalletPanel = lazyWalletComponent(async () => ReadyPanel);

const componentLoads = { count: 0 };
const FlakyWalletPanel = lazyWalletComponent(async () => {
    componentLoads.count += 1;
    if (componentLoads.count === 1) {
        throw new Error("Loading chunk failed");
    }
    return ReadyPanel;
});

describe("Wallet chunk retry", () => {
    afterEach(() => {
        __webpack_require__.e = loadChunk;
    });

    it("offers Retry after every download of the wallet providers fails, then recovers", () => {
        const network = { blocked: true, failures: 0 };
        __webpack_require__.e = (chunkId) => {
            if (network.blocked && String(chunkId).includes("WalletHostRuntime")) {
                network.failures += 1;
                return Promise.reject(new Error(`Loading chunk ${chunkId} failed`));
            }
            return loadChunk(chunkId);
        };
        cy.clock();
        mountWithProviders(<WalletPanel />);
        // Four attempts in all, 0.5 s, 1 s and 2 s apart.
        cy.wrap(network).its("failures").should("equal", 1);
        cy.tick(500);
        cy.wrap(network).its("failures").should("equal", 2);
        cy.tick(1000);
        cy.wrap(network).its("failures").should("equal", 3);
        cy.tick(2000);
        cy.wrap(network).its("failures").should("equal", 4);
        cy.contains(".ant-alert", "Wallet tools could not load").should("be.visible");
        cy.contains("Wallet panel ready").should("not.exist");
        screenshotStep("wallet-chunk-load-failed");
        cy.then(() => {
            network.blocked = false;
        });
        cy.contains(".ant-alert button", "Retry").click();
        cy.contains("Wallet panel ready").should("be.visible");
        cy.contains(".ant-alert", "Wallet tools could not load").should("not.exist");
        cy.wrap(network).its("failures").should("equal", 4);
        screenshotStep("wallet-chunk-recovered");
    });

    it("retries a failed wallet component download without any user action", () => {
        mountWithProviders(<FlakyWalletPanel />);
        cy.contains("Wallet panel ready").should("be.visible");
        cy.contains(".ant-alert", "Wallet tools could not load").should("not.exist");
        cy.wrap(componentLoads).its("count").should("equal", 2);
    });
});
