import type { UploadFile } from "antd/es/upload/interface";
import { uploadMedia } from "../../mediaApi";

// Weak keys release the cache when the form's selected files are no longer referenced.
const uploadedImages = new WeakMap<File, Map<string, string>>();

const uploadImageOnce = async (url: string, file: File): Promise<string> => {
    const uploads = uploadedImages.get(file) || new Map<string, string>();
    const existingId = uploads.get(url);
    if (existingId) {
        return existingId;
    }

    const media = await uploadMedia(url, file);
    uploads.set(url, media.id);
    uploadedImages.set(file, uploads);
    return media.id;
};

/**
 * Resolves a fileList from the ImageUploadField into a media ID for the mutation.
 *
 * Returns:
 * - string (media ID) if a new file was uploaded
 * - undefined if the existing image is unchanged
 * - null if the image was removed
 */
export const resolveImageId = async (
    url: string,
    fileList: UploadFile[] | undefined,
    existingImageId?: string | null,
): Promise<string | undefined | null> => {
    if (!fileList || fileList.length === 0) {
        return existingImageId ? null : undefined;
    }

    const file = fileList[0];

    // Existing image placeholder (uid "-1") — no change
    if (file.uid === "-1") {
        return undefined;
    }

    // New file selected — upload it
    return uploadImageOnce(url, file.originFileObj as File);
};

/**
 * Resolves the GalleryUploadField fileList into ordered media IDs for the mutation.
 * Existing gallery entries use their media ID as uid; new files are uploaded one by one in list order.
 *
 * Returns undefined when the form has no gallery field.
 */
export const resolveGalleryIds = async (
    url: string,
    fileList: UploadFile[] | undefined,
): Promise<string[] | undefined> => {
    if (!fileList) {
        return undefined;
    }

    return fileList.reduce<Promise<string[]>>(async (previous, file) => {
        const ids = await previous;
        if (!file.originFileObj) {
            return [...ids, file.uid];
        }

        return [...ids, await uploadImageOnce(url, file.originFileObj)];
    }, Promise.resolve([]));
};
