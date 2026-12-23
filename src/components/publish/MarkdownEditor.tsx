import * as React from "react";

import { Skeleton, Typography } from "antd";

import { LONG_TEXT_INPUT_MAX_LENGTH } from "../form/constants";

// The editor (with its syntax highlighter) is over 1 MB. Cards with a Repost action render this component, so it is not
// part of any page's own load. webpackPrefetch has the browser download it at idle priority once the page has loaded,
// so it is already there when someone (a person or an agent) opens the editor.
const MDEditor = React.lazy(() => import(/* webpackPrefetch: true */ "@uiw/react-md-editor"));

interface MarkdownEditorProps extends Pick<React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    "id" | "name" | "disabled" | "required" | "onBlur" | "aria-label" | "aria-labelledby" | "aria-describedby" | "aria-invalid" | "aria-required"> {
    value?: string | null;
    onChange?: (value: string) => void;
    rows?: number;
    placeholder?: string;
}
export const MarkdownEditor: React.FunctionComponent<MarkdownEditorProps> = (props) => {
    const value = props.value ?? "";
    const rows = props.rows === undefined ? 6 : props.rows;
    const remainingCharacters = LONG_TEXT_INPUT_MAX_LENGTH - value.length;
    return (
        <div className="MarkdownEditor" data-color-mode="dark">
            <React.Suspense fallback={<Skeleton.Input active block style={{ height: rows * 28 }} />}>
                <MDEditor
                    value={value}
                    onChange={(val) => props.onChange?.(val ?? "")}
                    height={rows * 28}
                    preview="edit"
                    textareaProps={{
                        id: props.id,
                        name: props.name,
                        disabled: props.disabled,
                        required: props.required,
                        onBlur: props.onBlur,
                        "aria-label": props["aria-label"],
                        "aria-labelledby": props["aria-labelledby"],
                        "aria-describedby": props["aria-describedby"],
                        "aria-invalid": props["aria-invalid"],
                        "aria-required": props["aria-required"],
                        placeholder: props.placeholder,
                    }}
                />
            </React.Suspense>
            <Typography.Text type="secondary" aria-live="polite">
                {remainingCharacters > 0 ? remainingCharacters : 0} characters left
            </Typography.Text>
        </div>
    );
};
