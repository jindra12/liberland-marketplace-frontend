import {
    ClaimCompanyListingDocument,
    CompanyClaimPreviewDocument,
    ConfirmCompanyClaimDocument,
    PublishCompanyListingDocument,
    useClaimCompanyListingMutation as useClaimCompanyListingMutationSingle,
    useCompanyClaimPreviewQuery as useCompanyClaimPreviewQuerySingle,
    useConfirmCompanyClaimMutation as useConfirmCompanyClaimMutationSingle,
    usePublishCompanyListingMutation as usePublishCompanyListingMutationSingle,
} from "../../generated/graphql";
import { enhancedMutationFactory, enhancedQueryFactory } from "../hooks";

export const usePublishCompanyListingMutation = enhancedMutationFactory(
    usePublishCompanyListingMutationSingle,
    PublishCompanyListingDocument,
);
export const useClaimCompanyListingMutation = enhancedMutationFactory(
    useClaimCompanyListingMutationSingle,
    ClaimCompanyListingDocument,
);
export const useConfirmCompanyClaimMutation = enhancedMutationFactory(
    useConfirmCompanyClaimMutationSingle,
    ConfirmCompanyClaimDocument,
);
export const useCompanyClaimPreviewQuery = enhancedQueryFactory(
    useCompanyClaimPreviewQuerySingle,
    CompanyClaimPreviewDocument,
    false,
);
