import type { GalleryImage, GalleryMedia, ImageDoc, MediaSize, MediaUrls } from "../../../types";

const MEDIA_SIZES: MediaSize[] = ["thumbnail", "square", "medium", "large", "xlarge"];

/**
 * The URL of the requested resized copy, else the next larger one, else the original.
 * Payload skips sizes wider than the upload, and SVGs and other non-images have none.
 */
export const getMediaUrl = (media: MediaUrls | null | undefined, size: MediaSize): string =>
    MEDIA_SIZES.slice(MEDIA_SIZES.indexOf(size))
        .map((name) => media?.sizes?.[name]?.url)
        .find(Boolean) ||
    media?.url ||
    "";

/** Absolute URL of the doc's image. Defaults to the 300px thumbnail, which covers list avatars and thumbs. */
export const getImage = (doc?: ImageDoc, size: MediaSize = "thumbnail"): string => {
    const url = getMediaUrl(doc?.image, size);

    if (!url || !doc?.serverURL) {
        return "";
    }

    return new URL(url, doc.serverURL).toString();
};

export const getGalleryImages = (
    gallery: GalleryMedia[] | null | undefined,
    serverURL: string | null | undefined,
): GalleryImage[] =>
    (gallery ?? [])
        .map((media) => ({
            id: media.id,
            src: getImage({ image: media, serverURL }, "xlarge"),
            thumbnailSrc: getImage({ image: media, serverURL }),
            alt: media.alt || media.filename || "Gallery image",
        }))
        .filter((image) => image.src);
