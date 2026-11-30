import useLocalStorage from "use-local-storage";

export const CART_SECRETS_INDEX_KEY = "cart.secrets";

export type CartSecretEntry = {
    url: string;
    secret: string;
};

export const EMPTY_CART_SECRETS: CartSecretEntry[] = [];

/** Saved cart access can be stale or edited by hand; anything other than a list means no saved carts. */
export const parseCartSecrets = (stored: string): CartSecretEntry[] => {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : EMPTY_CART_SECRETS;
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
