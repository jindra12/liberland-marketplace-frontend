import * as React from "react";

import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { Button, Flex, Form } from "antd";
import type { UploadFile } from "antd/es/upload/interface";

import { GALLERY_FIELD_NAME } from "./constants";
import { moveFile } from "./utils";

interface GalleryUploadItemProps {
    originNode: React.ReactElement;
    file: UploadFile;
    fileList: UploadFile[];
}

export const GalleryUploadItem: React.FunctionComponent<GalleryUploadItemProps> = (props) => {
    const form = Form.useFormInstance();
    const index = props.fileList.findIndex((file) => file.uid === props.file.uid);
    const move = (to: number) =>
        form.setFields([{ name: GALLERY_FIELD_NAME, value: moveFile(props.fileList, index, to), touched: true }]);

    return (
        <Flex vertical gap={4} className="GalleryUpload__item">
            {props.originNode}
            <Flex justify="center" gap={4}>
                <Button
                    size="small"
                    type="text"
                    icon={<LeftOutlined />}
                    aria-label="Move image earlier"
                    disabled={index === 0}
                    onClick={() => move(index - 1)}
                />
                <Button
                    size="small"
                    type="text"
                    icon={<RightOutlined />}
                    aria-label="Move image later"
                    disabled={index === props.fileList.length - 1}
                    onClick={() => move(index + 1)}
                />
            </Flex>
        </Flex>
    );
};
