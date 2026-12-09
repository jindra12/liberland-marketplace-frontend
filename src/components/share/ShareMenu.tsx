import * as React from "react";

import { DownOutlined, LinkOutlined, ShareAltOutlined } from "@ant-design/icons";
import { Button, Divider, Flex, Popover } from "antd";
import type { ButtonProps } from "antd";

import { ReportAction } from "../report/ReportAction";

import { SHARE_SITES } from "./constants";
import { NativeShareButton } from "./NativeShareButton";
import { ShareRepostAction } from "./ShareRepostAction";
import { SubscribeButton } from "./SubscribeButton/SubscribeButton";
import type { SubscriptionTarget } from "./SubscribeButton/types";
import { useCopyLink } from "./useCopyLink";

type ShareMenuProps = {
    title: string;
    text: string;
    url: string;
    serverURL?: string | null;
    subscriptionTarget?: SubscriptionTarget | null;
    /** The link a repost points at; adds Repost to the menu. */
    repostLink?: string;
    /** The path a report points at; adds Report to the menu. */
    reportPath?: string;
    className?: string;
    size?: ButtonProps["size"];
    type?: ButtonProps["type"];
};

/** One "Share" button whose menu holds every share action: social sites, copy link, subscribe, repost and report. */
export const ShareMenu: React.FunctionComponent<ShareMenuProps> = (props) => {
    const [open, setOpen] = React.useState(false);
    const { copyLink, messageContextHolder } = useCopyLink();
    const payload = { url: props.url, title: props.title, text: props.text };

    const content = (
        <Flex
            vertical
            gap={2}
            className="ShareMenu"
            onClick={() => {
                setOpen(false);
            }}
        >
            <Flex gap={8} className="ShareMenu__sites">
                {SHARE_SITES.map((site) => (
                    <React.Fragment key={site.key}>{site.render(payload)}</React.Fragment>
                ))}
            </Flex>
            <Divider className="ShareMenu__divider" />
            <Button
                type="text"
                icon={<LinkOutlined />}
                className="ShareMenu__item"
                onClick={async () => {
                    await copyLink(props.url);
                }}
            >
                Copy link
            </Button>
            <NativeShareButton
                url={props.url}
                title={props.title}
                text={props.text}
                label="Share via…"
                type="text"
                className="ShareMenu__item"
            />
            {props.subscriptionTarget && (
                <SubscribeButton {...props.subscriptionTarget} type="text" className="ShareMenu__item" />
            )}
            {(props.repostLink || props.reportPath) && <Divider className="ShareMenu__divider" />}
            {props.repostLink && (
                <ShareRepostAction contentLink={props.repostLink} serverURL={props.serverURL} className="ShareMenu__item" />
            )}
            {props.reportPath && (
                <ReportAction
                    contentLink={props.reportPath}
                    serverURL={props.serverURL}
                    label="Report"
                    className="ShareMenu__item"
                />
            )}
        </Flex>
    );

    return (
        <>
            {messageContextHolder}
            <Popover
                trigger="click"
                placement="bottomRight"
                arrow={false}
                open={open}
                onOpenChange={setOpen}
                content={content}
                rootClassName="ShareMenu__popover"
            >
                <Button
                    icon={<ShareAltOutlined />}
                    size={props.size || "middle"}
                    type={props.type || "default"}
                    aria-haspopup="menu"
                    aria-expanded={open}
                    className={["ShareMenu__trigger", props.className].filter(Boolean).join(" ")}
                >
                    Share
                    <DownOutlined className="ShareMenu__chevron" />
                </Button>
            </Popover>
        </>
    );
};
