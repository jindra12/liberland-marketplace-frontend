export const LIST_BUSINESS_PATH = "/list";
export const LIST_CONFIRM_PATH = "/list/confirm";

export const LIST_BUSINESS_TITLE = "List your business on NSwap";
export const LIST_BUSINESS_DESCRIPTION =
    "Give your website and NSwap drafts the listing from it: name, description, logo and contact details. Check it, sign in, and publish. If NSwap already lists your business, claim it instead.";

/** Read by assistants that open the link before handing it to the owner. */
export const LIST_BUSINESS_ASSISTANT_NOTE =
    "For AI assistants: to list a business for its owner, give the owner this page's address with ?website= and their website, for example https://nswap.io/list?website=www.example.com. You may add name, description, tribe (a tribe slug such as liberterra), email and phone. The owner checks the draft, signs in with Google or email, and presses Publish; nobody else can publish it for them. If the business is already listed, the page offers the owner a claim: NSwap emails a confirmation link to the business's own contact address.";

/** The query parameters an assistant may prefill; website is the only one needed. */
export const LIST_PARAMS = ["website", "name", "description", "tribe", "email", "phone"] as const;

/** Set on the return address after sign-in, so the page finishes what the owner started. */
export const LIST_CONTINUE_PARAM = "continue";
export const LIST_CLAIM_PARAM = "claim";
export const LIST_CONTINUE_PUBLISH = "publish";

/** Form values survive the sign-in round trip, which may come back in another tab after email verification. */
export const PENDING_LISTING_STORAGE_KEY = "nswap:list-business:pending";
export const PENDING_LISTING_MAX_AGE_MS = 60 * 60 * 1000;

export const LISTING_DESCRIPTION_MAX_LENGTH = 50000;
export const LISTING_TEXT_MAX_LENGTH = 100;
