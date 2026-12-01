import useLocalStorage from "use-local-storage";
import { z } from "zod";

export const CART_SECRETS_INDEX_KEY = "cart.secrets";

export type CartSecretEntry = {
    url: string;
    secret: string;
};

export const EMPTY_CART_SECRETS: CartSecretEntry[] = [];

const cartSecretsSchema = z.array(
    z.object({
        url: z.string().min(1),
        secret: z.string().min(1),
    }),
);

/** Treat an invalid saved cart list as empty. */
export const parseCartSecrets = (stored: string): CartSecretEntry[] => {
    const result = cartSecretsSchema.safeParse(JSON.parse(stored));
    return result.success ? result.data : EMPTY_CART_SECRETS;
};

const CART_SECRETS_STORAGE_OPTIONS = { parser: parseCartSecrets };

export const useCartSecrets = () =>
    useLocalStorage<CartSecretEntry[]>(CART_SECRETS_INDEX_KEY, EMPTY_CART_SECRETS, CART_SECRETS_STORAGE_OPTIONS);

export const readStoredCartSecret = (serverUrl: string): string => {
    const stored = window.localStorage.getItem(CART_SECRETS_INDEX_KEY);
    if (!stored) {
        return "";
    }
    try {
        return parseCartSecrets(stored).find((entry) => entry.url === serverUrl)?.secret || "";
    } catch (error) {
        console.error("Could not read saved cart access", error);
        return "";
    }
};
