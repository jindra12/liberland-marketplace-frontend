import * as React from "react";

import { Flex, Image } from "antd";

import type { GalleryMedia } from "../../types";

import { getGalleryImages } from "./image/utils";

interface EntityGalleryProps {
    gallery?: GalleryMedia[] | null;
    serverURL?: string | null;
}

export const EntityGallery: React.FunctionComponent<EntityGalleryProps> = (props) => {
    const images = getGalleryImages(props.gallery, props.serverURL);

    if (images.length === 0) {
        return null;
    }

    return (
        <Image.PreviewGroup>
            <Flex wrap gap={8} className="EntityGallery" aria-label="Gallery">
                {images.map((image) => (
                    <Image
                        key={image.id}
                        src={image.thumbnailSrc}
                        alt={image.alt}
                        loading="lazy"
                        preview={{ src: image.src }}
                        rootClassName="EntityGallery__item"
                        className="EntityGallery__thumbnail"
                    />
                ))}
            </Flex>
        </Image.PreviewGroup>
    );
};
