"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.markdownToPdf = markdownToPdf;
const pdfkit_1 = __importDefault(require("pdfkit"));
/** Minimal Markdown → PDF (headings, paragraphs, bullets, pipe tables, rules). Agreements are legal text: layout is deliberately plain and stable. */
function markdownToPdf(md, meta) {
    return new Promise((resolve, reject) => {
        const doc = new pdfkit_1.default({ size: 'A4', margins: { top: 56, bottom: 64, left: 56, right: 56 }, info: { Title: meta.title, Producer: 'Lending Platform' }, bufferPages: true });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
        const lines = md.split('\n');
        let i = 0;
        const width = doc.page.width - 112;
        while (i < lines.length) {
            const line = lines[i];
            if (/^#\s/.test(line))
                doc.moveDown(0.6).font('Helvetica-Bold').fontSize(18).text(line.replace(/^#\s/, '')).moveDown(0.3);
            else if (/^##\s/.test(line))
                doc.moveDown(0.5).font('Helvetica-Bold').fontSize(13).text(line.replace(/^##\s/, '')).moveDown(0.2);
            else if (/^###\s/.test(line))
                doc.moveDown(0.3).font('Helvetica-Bold').fontSize(11).text(line.replace(/^###\s/, ''));
            else if (/^---+$/.test(line.trim())) {
                doc.moveDown(0.3);
                doc.moveTo(56, doc.y).lineTo(56 + width, doc.y).strokeColor('#999').stroke();
                doc.moveDown(0.3);
            }
            else if (/^\s*[-*]\s/.test(line))
                doc.font('Helvetica').fontSize(10).text('•  ' + line.replace(/^\s*[-*]\s/, ''), { indent: 10, width });
            else if (/^\|/.test(line)) {
                const rows = [];
                while (i < lines.length && /^\|/.test(lines[i])) {
                    if (!/^\|[\s:|-]+\|$/.test(lines[i]))
                        rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim()));
                    i++;
                }
                i--;
                const cols = Math.max(...rows.map((r) => r.length));
                const cw = width / cols;
                rows.forEach((r, ri) => {
                    if (doc.y > doc.page.height - 90)
                        doc.addPage();
                    const y = doc.y;
                    doc.font(ri === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
                    r.forEach((cell, ci) => doc.text(cell, 56 + ci * cw, y, { width: cw - 4, lineBreak: false, ellipsis: true }));
                    doc.y = y + 13;
                    doc.x = 56;
                });
                doc.moveDown(0.4);
            }
            else if (line.trim() === '')
                doc.moveDown(0.4);
            else
                doc.font('Helvetica').fontSize(10).text(line.replace(/\*\*(.+?)\*\*/g, '$1'), { width, align: 'left' });
            i++;
        }
        const range = doc.bufferedPageRange();
        for (let p = 0; p < range.count; p++) {
            doc.switchToPage(p);
            doc.font('Helvetica').fontSize(7.5).fillColor('#666').text(`${meta.footer}  ·  Page ${p + 1} of ${range.count}`, 56, doc.page.height - 40, { width, align: 'center' });
        }
        doc.end();
    });
}
//# sourceMappingURL=pdf.js.map