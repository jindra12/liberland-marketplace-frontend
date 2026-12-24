import { SITE_URL } from "../../siteUrl";

const LINK_PROTOCOLS = ["http:", "https:"];

/** A backend's link when it is a web address, or a path on this site; nothing for any other scheme. */
export const toWebHref = (value?: string | null): string | undefined =>
    value && URL.canParse(value, SITE_URL) && LINK_PROTOCOLS.includes(new URL(value, SITE_URL).protocol)
        ? value
        : undefined;
