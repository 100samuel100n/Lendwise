/** Minimal Markdown → PDF (headings, paragraphs, bullets, pipe tables, rules). Agreements are legal text: layout is deliberately plain and stable. */
export declare function markdownToPdf(md: string, meta: {
    title: string;
    footer: string;
}): Promise<Buffer>;
