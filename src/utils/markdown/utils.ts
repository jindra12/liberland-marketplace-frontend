import removeMarkdown from "remove-markdown";

export const stripMarkdownToText = (markdown: string): string => {
    return removeMarkdown(markdown).replace(/&nbsp;/g, " ");
};
