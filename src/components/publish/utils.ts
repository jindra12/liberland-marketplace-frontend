import type { QueryClient } from "@tanstack/react-query";
import type { UploadFile } from "antd/es/upload/interface";
import { BACKEND_URL } from "../../gqlFetcher";
import type { GalleryMedia } from "../../types";
import { getGalleryImages } from "../shared/image/utils";

export const normFile = (
    e:
        | {
              fileList?: UploadFile[];
          }
        | UploadFile[],
) => {
    if (Array.isArray(e)) return e;
    return e?.fileList;
};

export const buildGalleryFileList = (
    gallery: GalleryMedia[] | null | undefined,
    serverUrl: string,
): UploadFile[] =>
    getGalleryImages(gallery, serverUrl).map((image) => ({
        uid: image.id,
        name: image.alt,
        status: "done",
        url: image.src,
        thumbUrl: image.thumbnailSrc,
    }));

export const moveFile = (fileList: UploadFile[], from: number, to: number): UploadFile[] => {
    const remaining = fileList.filter((_, index) => index !== from);
    return [...remaining.slice(0, to), fileList[from], ...remaining.slice(to)];
};

export const getUploadPreviewSrc = (file: UploadFile): string =>
    file.originFileObj ? URL.createObjectURL(file.originFileObj) : file.url || "";

export const invalidatePublishedEntityQueries = async (client: QueryClient, entityName: string, serverUrl: string) => {
    const plural = entityName === "Company" ? "Companies" : `${entityName}s`;
    await client.invalidateQueries({
        predicate: (query) => {
            const operation = query.queryKey[0];
            const variables = query.queryKey[1];
            const source = query.queryKey.includes(serverUrl);
            const variablesSource =
                variables && typeof variables === "object" && "url" in variables ? variables.url : undefined;
            const matchesSource =
                source ||
                variablesSource === serverUrl ||
                (!variablesSource && query.queryKey.length <= 2 && serverUrl === BACKEND_URL);

            return (
                matchesSource &&
                typeof operation === "string" &&
                (operation.startsWith(`List${plural}`) ||
                    (entityName === "Post" && operation === "ListHotPosts") ||
                    operation === `Tribe${plural}` ||
                    operation.startsWith(`Search${plural}`) ||
                    operation === `${entityName}ById`)
            );
        },
    });
};
