import * as React from "react";

import { useNavigate } from "react-router-dom";

import { Button, Form, Input } from "antd";

import { buildListPath } from "./utils";

export const WebsiteStep: React.FunctionComponent = () => {
    const navigate = useNavigate();
    return (
        <Form
            layout="vertical"
            className="ListBusiness__form"
            onFinish={(values: { website: string }) => {
                navigate(buildListPath({ website: values.website }));
            }}
        >
            <Form.Item
                name="website"
                label="Your business website"
                rules={[{ required: true, message: "Enter your website, for example www.example.com" }]}
            >
                <Input size="large" placeholder="www.example.com" inputMode="url" autoFocus />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large">
                Draft my listing
            </Button>
        </Form>
    );
};
