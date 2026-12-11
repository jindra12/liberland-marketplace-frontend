import { stripMarkdownToText } from "../../../utils/markdown/utils";
import { Post_RelatedPosts_RelationTo, Post_RelatedPostsRelationshipInputRelationTo } from "../../../generated/graphql";

import type { MediaSize, MediaUrls } from "../../../types";
import { getMediaUrl } from "../image/utils";

import type { PostDoc, PostRelatedTarget, RelatedTargetInputSelection, RelatedTargetSelection } from "./types";

type RelatedTargetEntity = {
    id: string;
    title?: string | null;
    name?: string | null;
    identityName?: string | null;
    serverURL?: string | null;
    image?: MediaUrls | null;
    heroImage?: MediaUrls | null;
    company?: {
        image?: MediaUrls | null;
        serverURL?: string | null;
    } | null;
};

const toAbsoluteImageUrl = (
    media: MediaUrls | null | undefined,
    serverURL: string | null | undefined,
    size: MediaSize,
): string => {
    const url = getMediaUrl(media, size);

    if (!url || !serverURL) {
        return url && /^https?:\/\//.test(url) ? url : "";
    }

    if (/^https?:\/\//.test(url)) {
        return url;
    }

    return new URL(url, serverURL).toString();
};

const getCompanyImageUrl = (
    company: { image?: MediaUrls | null; serverURL?: string | null } | null | undefined,
    size: MediaSize,
): string => {
    return toAbsoluteImageUrl(company?.image, company?.serverURL, size);
};

const getRelatedSelectionLabel = (related: RelatedTargetEntity, relationTo: Post_RelatedPosts_RelationTo): string => {
    switch (relationTo) {
        case Post_RelatedPosts_RelationTo.Posts:
            return related.title || "Post";
        case Post_RelatedPosts_RelationTo.Companies:
            return related.name || "Company";
        case Post_RelatedPosts_RelationTo.Jobs:
            return related.title || "Job";
        case Post_RelatedPosts_RelationTo.Products:
            return related.name || "Product";
        case Post_RelatedPosts_RelationTo.Identities:
            return related.identityName || related.name || "Tribe";
        case Post_RelatedPosts_RelationTo.Startups:
            return related.title || "Venture";
    }

    return related.title || "Post";
};

export const getPostHeroImageUrl = (post?: PostDoc | null): string => {
    if (!post) {
        return "";
    }

    const directImage = toAbsoluteImageUrl(post.heroImage, post.serverURL || post.company?.serverURL, "large");
    if (directImage) {
        return directImage;
    }

    const relatedImage = post.relatedPosts?.map((related) => getRelatedTargetImageUrl(related)).find(Boolean);
    return relatedImage || "";
};

/** The post's own picture only, without the related-entity or company-logo fallbacks. Sized for the news-list thumb. */
export const getPostOwnImageUrl = (post?: PostDoc | null): string => {
    if (!post) {
        return "";
    }

    return toAbsoluteImageUrl(post.heroImage, post.serverURL || post.company?.serverURL, "thumbnail");
};

/** Plain-text teaser for news lists: the SEO description when set, otherwise the body without markdown. */
export const getPostExcerpt = (post?: PostDoc | null): string => {
    return stripMarkdownToText(post?.meta?.description || post?.content || "")
        .replace(/\s+/g, " ")
        .trim();
};

export const getPostCompanyImageUrl = (post?: PostDoc | null): string => {
    return getCompanyImageUrl(post?.company, "thumbnail");
};

/** A related entity's picture, sized for the post hero it stands in for. */
export const getRelatedTargetImageUrl = (related?: PostRelatedTarget | null): string => {
    if (!related?.value || !related.relationTo) {
        return "";
    }

    const relatedValue = related.value as RelatedTargetEntity;

    switch (related.relationTo) {
        case Post_RelatedPosts_RelationTo.Posts:
            return (
                toAbsoluteImageUrl(relatedValue.heroImage, relatedValue.serverURL, "large") ||
                getCompanyImageUrl(relatedValue.company, "large")
            );
        case Post_RelatedPosts_RelationTo.Companies:
            return getCompanyImageUrl(relatedValue, "large");
        case Post_RelatedPosts_RelationTo.Jobs:
        case Post_RelatedPosts_RelationTo.Products:
        case Post_RelatedPosts_RelationTo.Startups:
            return (
                toAbsoluteImageUrl(relatedValue.image, relatedValue.serverURL, "large") ||
                getCompanyImageUrl(relatedValue.company, "large")
            );
        case Post_RelatedPosts_RelationTo.Identities:
            return toAbsoluteImageUrl(relatedValue.image, relatedValue.serverURL, "large");
        default:
            return "";
    }
};

export const getRelatedTargetSelection = (related?: PostRelatedTarget | null): RelatedTargetSelection | null => {
    if (!related?.value || !related.relationTo) {
        return null;
    }

    const relatedValue = related.value as RelatedTargetEntity;

    return {
        relationTo: related.relationTo,
        value: relatedValue.id,
        serverURL: relatedValue.serverURL || relatedValue.company?.serverURL,
        label: getRelatedSelectionLabel(relatedValue, related.relationTo),
    };
};

export const getRelatedTargetInputSelection = (
    selection?: RelatedTargetSelection | null,
): RelatedTargetInputSelection | null => {
    if (!selection) {
        return null;
    }

    switch (selection.relationTo) {
        case Post_RelatedPosts_RelationTo.Posts:
            return {
                relationTo: Post_RelatedPostsRelationshipInputRelationTo.Posts,
                value: selection.value,
            };
        case Post_RelatedPosts_RelationTo.Companies:
            return {
                relationTo: Post_RelatedPostsRelationshipInputRelationTo.Companies,
                value: selection.value,
            };
        case Post_RelatedPosts_RelationTo.Jobs:
            return {
                relationTo: Post_RelatedPostsRelationshipInputRelationTo.Jobs,
                value: selection.value,
            };
        case Post_RelatedPosts_RelationTo.Products:
            return {
                relationTo: Post_RelatedPostsRelationshipInputRelationTo.Products,
                value: selection.value,
            };
        case Post_RelatedPosts_RelationTo.Identities:
            return {
                relationTo: Post_RelatedPostsRelationshipInputRelationTo.Identities,
                value: selection.value,
            };
        case Post_RelatedPosts_RelationTo.Startups:
            return {
                relationTo: Post_RelatedPostsRelationshipInputRelationTo.Startups,
                value: selection.value,
            };
    }

    return null;
};

export const getPostRelatedTargetText = (related?: PostRelatedTarget | null): string => {
    if (!related?.value || !related.relationTo) {
        return "";
    }

    return getRelatedSelectionLabel(related.value as RelatedTargetEntity, related.relationTo);
};
