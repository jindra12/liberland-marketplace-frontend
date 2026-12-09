import * as React from "react";

import {
    FacebookIcon,
    FacebookShareButton,
    LinkedinIcon,
    LinkedinShareButton,
    RedditIcon,
    RedditShareButton,
    WhatsappIcon,
    WhatsappShareButton,
    XIcon,
    XShareButton,
} from "react-share";

type ShareSitePayload = {
    url: string;
    title: string;
    text: string;
};

type ShareSite = {
    key: string;
    render: (payload: ShareSitePayload) => React.ReactNode;
};

export const SHARE_SITE_ICON_SIZE = 36;

/** Social sites offered at the top of the share menu. */
export const SHARE_SITES: ShareSite[] = [
    {
        key: "x",
        render: (payload) => (
            <XShareButton url={payload.url} title={payload.text} aria-label="Share on X" className="ShareMenu__site">
                <XIcon size={SHARE_SITE_ICON_SIZE} round />
            </XShareButton>
        ),
    },
    {
        key: "facebook",
        render: (payload) => (
            <FacebookShareButton
                url={payload.url}
                hashtag="#nswap"
                aria-label="Share on Facebook"
                className="ShareMenu__site"
            >
                <FacebookIcon size={SHARE_SITE_ICON_SIZE} round />
            </FacebookShareButton>
        ),
    },
    {
        key: "linkedin",
        render: (payload) => (
            <LinkedinShareButton
                url={payload.url}
                title={payload.title}
                summary={payload.text}
                aria-label="Share on LinkedIn"
                className="ShareMenu__site"
            >
                <LinkedinIcon size={SHARE_SITE_ICON_SIZE} round />
            </LinkedinShareButton>
        ),
    },
    {
        key: "reddit",
        render: (payload) => (
            <RedditShareButton
                url={payload.url}
                title={payload.text}
                aria-label="Share on Reddit"
                className="ShareMenu__site"
            >
                <RedditIcon size={SHARE_SITE_ICON_SIZE} round />
            </RedditShareButton>
        ),
    },
    {
        key: "whatsapp",
        render: (payload) => (
            <WhatsappShareButton
                url={payload.url}
                title={payload.text}
                aria-label="Share on WhatsApp"
                className="ShareMenu__site"
            >
                <WhatsappIcon size={SHARE_SITE_ICON_SIZE} round />
            </WhatsappShareButton>
        ),
    },
];
