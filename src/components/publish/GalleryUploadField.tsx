import * as React from "react";

import { PlusOutlined } from "@ant-design/icons";
import { Form, Image, Modal, Upload } from "antd";

import type { GalleryMedia } from "../../types";

import { GALLERY_FIELD_NAME, GALLERY_MAX_IMAGES } from "./constants";
import { GalleryUploadItem } from "./GalleryUploadItem";
import { buildGalleryFileList, getUploadPreviewSrc, normFile } from "./utils";

interface GalleryUploadFieldProps {
    existingGallery?: GalleryMedia[] | null;
    serverUrl: string;
}

export const GalleryUploadField: React.FunctionComponent<GalleryUploadFieldProps> = (props) => {
    const [previewSrc, setPreviewSrc] = React.useState("");

    // Each locally created preview URL owns a browser resource until replaced, closed or unmounted.
    React.useEffect(
        () => () => {
            if (previewSrc.startsWith("blob:")) {
                URL.revokeObjectURL(previewSrc);
            }
        },
        [previewSrc],
    );

    return (
        <>
            <Form.Item
                name={GALLERY_FIELD_NAME}
                label="Gallery"
                extra={`Up to ${GALLERY_MAX_IMAGES} more images, shown after the main image. Use the arrows to change the order.`}
                valuePropName="fileList"
                getValueFromEvent={normFile}
                initialValue={buildGalleryFileList(props.existingGallery, props.serverUrl)}
                className="Publish__galleryField"
            >
                <Upload
                    listType="picture-card"
                    multiple
                    maxCount={GALLERY_MAX_IMAGES}
                    accept="image/*"
                    beforeUpload={() => false}
                    onPreview={(file) => setPreviewSrc(getUploadPreviewSrc(file))}
                    itemRender={(originNode, file, fileList) => (
                        <GalleryUploadItem originNode={originNode} file={file} fileList={fileList} />
                    )}
                    className="GalleryUpload"
                >
                    <div>
                        <PlusOutlined />
                        <div className="ImageUpload__label">Add images</div>
                    </div>
                </Upload>
            </Form.Item>
            <Modal open={previewSrc !== ""} footer={null} onCancel={() => setPreviewSrc("")}>
                <Image alt="Gallery preview" preview={false} src={previewSrc} className="ImageUpload__preview" />
            </Modal>
        </>
    );
};
