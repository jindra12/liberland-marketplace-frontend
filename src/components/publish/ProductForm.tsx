import * as React from "react";

import { DollarOutlined } from "@ant-design/icons";
import { Form, Input, InputNumber } from "antd";
import type { UploadFile } from "antd/es/upload/interface";

import { Product_ListingType, Product_Recurrence } from "../../generated/graphql";
import type { GalleryMedia } from "../../types";
import { CompanyField } from "../CompanyField";
import { LONG_TEXT_INPUT_MAX_LENGTH, TEXT_INPUT_MAX_LENGTH, buildMaxLengthRule } from "../form/constants";
import { useCreateProductMutation, useUpdateProductMutation } from "../hooks";
import { ListingFields } from "../listings/ListingFields";
import type { ListingFormValues } from "../listings/types";
import { buildListingInput } from "../listings/utils";
import { ProductParametersField } from "../productParameters/ProductParametersField";
import type { ProductParameterDraft } from "../productParameters/types";
import { buildProductParametersInput } from "../productParameters/utils";
import { toCents } from "../shared/product/utils";

import { CryptoAddressesField } from "./CryptoAddressesField/CryptoAddressesField";
import type { CryptoAddressesFormValue } from "./CryptoAddressesField/types";
import { buildCryptoAddressesInput } from "./CryptoAddressesField/utils";
import { FormNavigationGuard } from "./FormNavigationGuard";
import { FormSubmitButtons } from "./FormSubmitButtons";
import { GalleryUploadField } from "./GalleryUploadField";
import { ImageUploadField } from "./ImageUploadField";
import { MarkdownEditor } from "./MarkdownEditor";
import { ProductOrderableField } from "./ProductOrderableField";
import { ProductUrlField } from "./ProductUrlField";
import { useEntityForm } from "./useEntityForm";

interface ProductFormValues extends ListingFormValues {
    name: string | null;
    description?: string | null;
    priceInUSD?: string | number | null;
    url?: string | null;
    inventory?: number | null;
    orderable?: boolean | null;
    company?: string | null;
    cryptoAddresses?: CryptoAddressesFormValue | null;
    parameters?: ProductParameterDraft[] | null;
    imageFile?: UploadFile[];
    galleryFiles?: UploadFile[];
}
export interface ProductFormProps {
    mode: "create" | "edit";
    url: string;
    initialValues?: Partial<ProductFormValues> & {
        id?: string | null;
        existingImageUrl?: string | null;
        existingImageId?: string | null;
        existingGallery?: GalleryMedia[] | null;
    };
}
export const ProductForm: React.FunctionComponent<ProductFormProps> = (props) => {
    const createMutation = useCreateProductMutation();
    const updateMutation = useUpdateProductMutation();
    const defaults: Partial<ProductFormValues> = {
        ...props.initialValues,
        orderable: props.initialValues?.orderable ?? true,
        listingType: props.initialValues?.listingType ?? Product_ListingType.Product,
        recurrence: props.initialValues?.recurrence ?? Product_Recurrence.None,
    };
    const { form, draftRef, loading, onFinish } = useEntityForm({
        entityName: "Product",
        routePrefix: "/products-services",
        mode: props.mode,
        existingImageId: props.initialValues?.existingImageId,
        editId: props.initialValues?.id,
        createMutation,
        updateMutation,
        url: props.url,
        buildData: (values: ProductFormValues, imageId, galleryIds) => {
            const parameters = buildProductParametersInput(values.parameters);

            return {
                name: values.name,
                description: values.description,
                url: values.url,
                company: values.company,
                cryptoAddresses: buildCryptoAddressesInput(values.cryptoAddresses),
                ...(parameters !== undefined && {
                    parameters,
                }),
                priceInUSDEnabled: true,
                priceInUSD: values.priceInUSD ? toCents(Number(values.priceInUSD)) : null,
                inventory: values.inventory,
                orderable: values.orderable,
                ...buildListingInput(values),
                ...(imageId !== undefined && {
                    image: imageId,
                }),
                ...(galleryIds !== undefined && {
                    gallery: galleryIds,
                }),
            };
        },
        getCreateId: (r) => r.createProduct?.id,
        getUpdateId: (r) => r.updateProduct?.id,
    });
    return (
        <Form form={form} layout="vertical" onFinish={onFinish} initialValues={defaults} className="Publish__form">
            <FormNavigationGuard />
            <Form.Item
                name="name"
                label="Name"
                rules={[
                    {
                        required: true,
                    },
                    buildMaxLengthRule(TEXT_INPUT_MAX_LENGTH),
                ]}
                className="Publish__productNameField"
            >
                <Input />
            </Form.Item>
            <ListingFields />
            <Form.Item
                name="description"
                label="Description"
                rules={[buildMaxLengthRule(LONG_TEXT_INPUT_MAX_LENGTH)]}
                className="Publish__productDescriptionField"
            >
                <MarkdownEditor rows={6} placeholder="Supports Markdown formatting" />
            </Form.Item>
            <ImageUploadField existingImageUrl={props.initialValues?.existingImageUrl} serverUrl={props.url} />
            <GalleryUploadField existingGallery={props.initialValues?.existingGallery} serverUrl={props.url} />
            <Form.Item
                name="priceInUSD"
                label="Price (USD)"
                rules={[
                    {
                        required: true,
                        message: "Enter USD price",
                    },
                ]}
                className="Publish__productPriceField"
            >
                <Input
                    suffix={<DollarOutlined />}
                    placeholder="USD amount"
                    inputMode="decimal"
                    className="Publish__fullWidth Publish__priceField"
                />
            </Form.Item>
            <ProductUrlField />
            <Form.Item name="inventory" label="Inventory" className="Publish__productInventoryField">
                <InputNumber min={0} className="Publish__fullWidth" />
            </Form.Item>
            <ProductOrderableField />
            <Form.Item
                name="company"
                label="Company"
                rules={[
                    {
                        required: true,
                    },
                ]}
                className="Publish__productCompanyField"
            >
                <CompanyField serverURL={props.url} />
            </Form.Item>
            <ProductParametersField />
            <CryptoAddressesField description="Optional single payout wallet. If no product wallet is set, the company wallet is used at checkout." />
            <Form.Item>
                <FormSubmitButtons mode={props.mode} entityName="Product" loading={loading} draftRef={draftRef} />
            </Form.Item>
        </Form>
    );
};
