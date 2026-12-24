import removeMarkdown from "remove-markdown";
import { BLANK_RUN_MAX_LENGTH, EXCERPT_SOURCE_MAX_LENGTH } from "./constants";

const LONG_BLANK_RUN = new RegExp(`\\s{${BLANK_RUN_MAX_LENGTH},}`, "g");

export const stripMarkdownToText = (markdown: string): string => {
    const text = markdown.replace(LONG_BLANK_RUN, (blank) => blank.slice(0, BLANK_RUN_MAX_LENGTH));
    return removeMarkdown(text).replace(/&nbsp;/g, " ");
};

/** The start of a text without its markdown. The time it takes does not grow with the rest of the text. */
export const stripMarkdownStart = (markdown: string): string => {
    return stripMarkdownToText(markdown.slice(0, EXCERPT_SOURCE_MAX_LENGTH));
};
