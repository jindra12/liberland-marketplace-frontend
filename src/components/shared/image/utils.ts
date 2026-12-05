import type { GalleryImage, GalleryMedia, ImageDoc } from "../../../types";

export const getImage = (doc?: ImageDoc): string => {
    if (!doc?.image?.url || !doc.serverURL) {
        return "";
    }

    return new URL(doc.image.url, doc.serverURL).toString();
};

export const getGalleryImages = (
    gallery: GalleryMedia[] | null | undefined,
    serverURL: string | null | undefined,
): GalleryImage[] =>
    (gallery ?? [])
        .map((media) => ({
            id: media.id,
            src: getImage({ image: media, serverURL }),
            thumbnailSrc: getImage({ image: { url: media.thumbnailURL || media.url }, serverURL }),
            alt: media.alt || media.filename || "Gallery image",
        }))
        .filter((image) => image.src);
