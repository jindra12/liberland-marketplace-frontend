import * as React from "react";

import { Form, Input, Select } from "antd";
import type { UploadFile } from "antd/es/upload/interface";

import type { GalleryMedia } from "../../types";
import { LONG_TEXT_INPUT_MAX_LENGTH, TEXT_INPUT_MAX_LENGTH, buildMaxLengthRule } from "../form/constants";
import { useCreateCompanyMutation, useListIdentitiesQuery, useUpdateCompanyMutation } from "../hooks";

import { CompanyPaymentFields } from "./CompanyPayments/CompanyPaymentFields";
import { CryptoAddressesField } from "./CryptoAddressesField/CryptoAddressesField";
import type { CryptoAddressesFormValue } from "./CryptoAddressesField/types";
import { buildCryptoAddressesInput } from "./CryptoAddressesField/utils";
import { FormNavigationGuard } from "./FormNavigationGuard";
import { FormSubmitButtons } from "./FormSubmitButtons";
import { GalleryUploadField } from "./GalleryUploadField";
import { ImageUploadField } from "./ImageUploadField";
import { MarkdownEditor } from "./MarkdownEditor";
import { useEntityForm } from "./useEntityForm";

interface CompanyFormValues {
    name: string | null;
    description?: string | null;
    email?: string | null;
    phone?: string | null;
    website?: string | null;
    identity?: string | null;
    cryptoAddresses?: CryptoAddressesFormValue | null;
    paymentWebhookUrl?: string | null;
    acceptThirdwebDonations?: boolean | null;
    acceptThirdwebPayments?: boolean | null;
    imageFile?: UploadFile[];
    galleryFiles?: UploadFile[];
}
export interface CompanyFormProps {
    mode: "create" | "edit";
    url: string;
    initialValues?: Partial<CompanyFormValues> & {
        id?: string | null;
        existingImageUrl?: string | null;
        existingImageId?: string | null;
        existingGallery?: GalleryMedia[] | null;
        hasPaymentWebhookSecret?: boolean;
    };
}
export const CompanyForm: React.FunctionComponent<CompanyFormProps> = (props) => {
    const createMutation = useCreateCompanyMutation();
    const updateMutation = useUpdateCompanyMutation();
    const identitiesQuery = useListIdentitiesQuery({
        limit: 100,
        url: props.url,
    });
    const identities = identitiesQuery.data?.Identities?.docs ?? [];
    const { form, draftRef, loading, onFinish } = useEntityForm({
        entityName: "Company",
        routePrefix: "/companies",
        mode: props.mode,
        existingImageId: props.initialValues?.existingImageId,
        editId: props.initialValues?.id,
        createMutation,
        updateMutation,
        url: props.url,
        buildData: (values: CompanyFormValues, imageId, galleryIds) => {
            return {
                name: values.name,
                description: values.description,
                email: values.email,
                phone: values.phone,
                website: values.website,
                identity: values.identity,
                cryptoAddresses: buildCryptoAddressesInput(values.cryptoAddresses),
                paymentWebhookUrl: values.paymentWebhookUrl,
                acceptThirdwebDonations: values.acceptThirdwebDonations,
                acceptThirdwebPayments: values.acceptThirdwebPayments,
                ...(imageId !== undefined && {
                    image: imageId,
                }),
                ...(galleryIds !== undefined && {
                    gallery: galleryIds,
                }),
            };
        },
        getCreateId: (r) => r.createCompany?.id,
        getUpdateId: (r) => r.updateCompany?.id,
    });
    return (
        <Form
            form={form}
            layout="vertical"
            onFinish={onFinish}
            initialValues={props.initialValues}
            className="Publish__form"
        >
            <FormNavigationGuard />
            <Form.Item
                name="name"
                label="Company Name"
                rules={[
                    {
                        required: true,
                    },
                    buildMaxLengthRule(TEXT_INPUT_MAX_LENGTH),
                ]}
                className="Publish__companyNameField"
            >
                <Input />
            </Form.Item>
            <Form.Item
                name="description"
                label="Description"
                rules={[buildMaxLengthRule(LONG_TEXT_INPUT_MAX_LENGTH)]}
                className="Publish__companyDescriptionField"
            >
                <MarkdownEditor rows={6} placeholder="Supports Markdown formatting" />
            </Form.Item>
            <ImageUploadField existingImageUrl={props.initialValues?.existingImageUrl} serverUrl={props.url} />
            <GalleryUploadField existingGallery={props.initialValues?.existingGallery} serverUrl={props.url} />
            <Form.Item
                name="identity"
                label="Tribe"
                rules={[
                    {
                        required: true,
                        message: "Please select a tribe",
                    },
                ]}
                className="Publish__companyIdentityField"
            >
                <Select
                    loading={identitiesQuery.isLoading}
                    placeholder="Select a tribe"
                    options={identities.map((i) => ({
                        value: i.id,
                        label: i.name,
                    }))}
                />
            </Form.Item>
            <Form.Item
                name="email"
                label="Email"
                rules={[buildMaxLengthRule(TEXT_INPUT_MAX_LENGTH)]}
                className="Publish__companyEmailField"
            >
                <Input type="email" />
            </Form.Item>
            <Form.Item name="phone" label="Phone" rules={[buildMaxLengthRule(TEXT_INPUT_MAX_LENGTH)]} className="Publish__companyPhoneField">
                <Input />
            </Form.Item>
            <Form.Item name="website" label="Website" rules={[buildMaxLengthRule(TEXT_INPUT_MAX_LENGTH)]} className="Publish__companyWebsiteField">
                <Input />
            </Form.Item>
            <CryptoAddressesField
                description="Optional single payout wallet. If no product wallet is set, this wallet will be used at checkout."
            />
            <CompanyPaymentFields
                serverUrl={props.url}
                companyId={props.initialValues?.id}
                hasSecret={props.initialValues?.hasPaymentWebhookSecret || false}
            />
            <Form.Item>
                <FormSubmitButtons mode={props.mode} entityName="Company" loading={loading} draftRef={draftRef} />
            </Form.Item>
        </Form>
    );
};
