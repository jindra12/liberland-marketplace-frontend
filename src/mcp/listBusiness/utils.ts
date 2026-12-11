import { z } from "zod";

import { LIST_BUSINESS_ASSISTANT_NOTE } from "../../components/listBusiness/constants";
import type { ExistingCompanyListing, ListParams } from "../../components/listBusiness/types";
import { buildListPath } from "../../components/listBusiness/utils";
import { buildSiteUrl } from "../../siteUrl";

/** draft_company_listing input: the owner's website, and anything else the owner already told the assistant. */
export const draftCompanyListingSchema = z.object({
    website: z.string().trim().min(3).max(2048).describe("The business's website, for example www.example.com."),
    name: z.string().trim().max(100).optional().describe("The business's name, if the owner gave it."),
    description: z
        .string()
        .trim()
        .max(1500)
        .optional()
        .describe("A short description in the owner's words. Leave it out and NSwap reads one from the website."),
    tribe: z
        .string()
        .trim()
        .max(100)
        .optional()
        .describe("The tribe the business belongs to, as a slug or name, for example liberterra."),
    email: z.string().trim().max(100).optional().describe("The business's public contact email."),
    phone: z.string().trim().max(100).optional().describe("The business's public phone number."),
});

export type DraftCompanyListingInput = z.infer<typeof draftCompanyListingSchema>;

const describeNextStep = (existing: ExistingCompanyListing[] | null): string => {
    if (!existing) {
        return "Give the owner listUrl. The page checks whether NSwap already lists the business before it offers to publish.";
    }
    if (existing.length === 0) {
        return "NSwap does not list this website yet. Give the owner listUrl: they check the draft NSwap reads from their website, sign in with Google or email, and press Publish.";
    }
    return existing.some((listing) => listing.claimable)
        ? "NSwap already lists this business. Give the owner listUrl and tell them to press \"This is my business\" there: NSwap emails a confirmation link to the business's contact address, and the listing moves to the owner's account once they confirm."
        : "NSwap already lists this website under an owner's account. Tell the owner, and give them the listing's url; if they think the listing is wrong, they can report it there.";
};

/** What draft_company_listing returns: the one link the owner opens, and what the assistant should tell them. */
export const buildDraftCompanyListingResult = (
    input: DraftCompanyListingInput,
    existing: ExistingCompanyListing[] | null,
) => {
    const params: ListParams = {
        website: input.website,
        name: input.name,
        description: input.description,
        tribe: input.tribe,
        email: input.email,
        phone: input.phone,
    };
    return {
        website: input.website,
        existing,
        listUrl: buildSiteUrl(buildListPath(params)),
        nextStep: describeNextStep(existing),
        note: LIST_BUSINESS_ASSISTANT_NOTE,
    };
};

export const buildListMyBusinessPrompt = (website: string): string =>
    `I own the business at ${website} and want it listed on NSwap. Call draft_company_listing with website "${website}", plus the name, description, tribe, email or phone if I told you them. Then give me the listUrl it returns and tell me what to do there, following its nextStep. Do not publish anything for me: I check the draft, sign in and press Publish myself.`;
