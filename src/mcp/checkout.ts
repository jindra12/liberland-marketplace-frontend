import { getSiteUrl } from "../siteUrl";

export type CheckoutCartReference = { serverUrl: string; secret: string };

export type CheckoutCartSnapshot = CheckoutCartReference & {
    cart: {
        items?: Array<{
            quantity?: number | null;
            product?: {
                id?: string | null;
                name?: string | null;
                priceInUSD?: number | string | null;
                priceInETH?: number | string | null;
                priceInSOL?: number | string | null;
                priceInTRX?: number | string | null;
                cryptoAddresses?: Array<{ chain?: string | null; address?: string | null }> | null;
            } | null;
        }> | null;
    };
};

export const createCheckoutLink = (carts: CheckoutCartReference[]): string => {
    const payload = Buffer.from(JSON.stringify({ carts }), "utf8").toString("base64url");
    return `${getSiteUrl()}/order#mcpCheckout=${encodeURIComponent(payload)}`;
};

export const buildCheckoutPaymentSummary = (carts: CheckoutCartSnapshot[]) => {
    const items = carts.flatMap((entry) => (entry.cart.items ?? []).map((item) => ({
        serverUrl: entry.serverUrl,
        productId: item.product?.id ?? null,
        productName: item.product?.name ?? null,
        quantity: item.quantity ?? 0,
        prices: {
            USD: item.product?.priceInUSD ?? null,
            ETH: item.product?.priceInETH ?? null,
            SOL: item.product?.priceInSOL ?? null,
            TRX: item.product?.priceInTRX ?? null,
        },
        paymentWallets: item.product?.cryptoAddresses ?? [],
    })));
    const wallets = items.flatMap((item) => item.paymentWallets).filter((wallet) => wallet.chain);
    const chainRequirements = [...Map.groupBy(wallets, (wallet) => wallet.chain)].map(([chain, paymentWallets]) => ({
        chain,
        paymentWallets,
    }));

    return { backendCount: carts.length, items, chainRequirements };
};
