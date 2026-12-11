import * as React from "react";

import { Alert, Button, Form, Image, Input, Select } from "antd";

import { MarkdownEditor } from "../publish/MarkdownEditor";

import { AutoStart } from "./AutoStart";
import { LISTING_DESCRIPTION_MAX_LENGTH, LISTING_TEXT_MAX_LENGTH } from "./constants";
import type { CompanyListingDraft, ListingFormValues, ListParams, TribeOption } from "./types";
import { buildInitialValues } from "./utils";

export interface ListingFormProps {
    draft: CompanyListingDraft;
    params: ListParams;
    pending: ListingFormValues | null;
    tribes: TribeOption[];
    isSignedIn: boolean;
    loading: boolean;
    error: string | null;
    autoSubmit: boolean;
    onAutoSubmitted: () => void;
    onSubmit: (values: ListingFormValues) => Promise<void>;
}

export const ListingForm: React.FunctionComponent<ListingFormProps> = (props) => {
    const [form] = Form.useForm<ListingFormValues>();
    return (
        <Form
            form={form}
            layout="vertical"
            className="ListBusiness__form"
            initialValues={buildInitialValues(props.draft, props.params, props.tribes, props.pending)}
            onFinish={props.onSubmit}
        >
            {!props.draft.fetched && (
                <Alert
                    className="ListBusiness__notice"
                    type="warning"
                    showIcon
                    message="NSwap could not read this website, so please fill in the details yourself."
                />
            )}
            <Form.Item noStyle shouldUpdate={(previous, next) => previous.imageUrl !== next.imageUrl}>
                {() =>
                    form.getFieldValue("imageUrl") ? (
                        <Image
                            className="ListBusiness__logo"
                            preview={false}
                            src={form.getFieldValue("imageUrl")}
                            alt="Logo from your website"
                        />
                    ) : null
                }
            </Form.Item>
            <Form.Item name="imageUrl" label="Logo (image address)" rules={[{ type: "url" }]}>
                <Input placeholder="https://www.example.com/logo.png" />
            </Form.Item>
            <Form.Item
                name="name"
                label="Business name"
                rules={[{ required: true }, { max: LISTING_TEXT_MAX_LENGTH }]}
            >
                <Input size="large" />
            </Form.Item>
            <Form.Item name="description" label="Description" rules={[{ max: LISTING_DESCRIPTION_MAX_LENGTH }]}>
                <MarkdownEditor rows={6} placeholder="What does your business do?" />
            </Form.Item>
            <Form.Item name="identity" label="Tribe" rules={[{ required: true, message: "Choose the tribe your business belongs to" }]}>
                <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder="Choose a tribe"
                    options={props.tribes.map((tribe) => ({ label: tribe.name, value: tribe.id }))}
                />
            </Form.Item>
            <Form.Item name="email" label="Contact email" rules={[{ type: "email" }]}>
                <Input />
            </Form.Item>
            <Form.Item name="phone" label="Phone" rules={[{ max: LISTING_TEXT_MAX_LENGTH }]}>
                <Input />
            </Form.Item>
            <Form.Item name="website" label="Website">
                <Input disabled />
            </Form.Item>
            {props.error && <Alert className="ListBusiness__notice" type="error" showIcon message={props.error} />}
            <Button type="primary" htmlType="submit" size="large" loading={props.loading}>
                {props.isSignedIn ? "Publish my business" : "Sign in and publish"}
            </Button>
            {props.autoSubmit && (
                <AutoStart
                    onStart={() => {
                        props.onAutoSubmitted();
                        form.submit();
                    }}
                />
            )}
        </Form>
    );
};
