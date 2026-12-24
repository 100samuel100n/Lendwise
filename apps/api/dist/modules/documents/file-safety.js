"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.sniff = sniff;
exports.pdfActiveContent = pdfActiveContent;
exports.sanitiseImage = sanitiseImage;
exports.clamScan = clamScan;
const node_net_1 = require("node:net");
/** Content-type is decided from the file's MAGIC BYTES, never from the client-supplied name or MIME header. */
function sniff(buf) {
    if (buf.length > 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-')
        return { mime: 'application/pdf', ext: 'pdf' };
    if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
        return { mime: 'image/jpeg', ext: 'jpg' };
    if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
        return { mime: 'image/png', ext: 'png' };
    if (buf.length > 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3)
        return { mime: 'video/webm', ext: 'webm' }; // EBML header (WebM)
    if (buf.length > 12 && buf.subarray(4, 8).toString('latin1') === 'ftyp')
        return { mime: 'video/mp4', ext: 'mp4' }; // iOS Safari records MP4
    return null;
}
const ACTIVE_PDF_TOKENS = ['/JavaScript', '/JS', '/Launch', '/EmbeddedFile', '/OpenAction', '/AA', '/RichMedia', '/XFA', '/SubmitForm', '/GoToR', '/URI'];
/**
 * Basic active-content rejection for PDFs. This is defence-in-depth, NOT full content-disarm-and-reconstruction:
 * objects inside compressed object streams are not visible to a byte scan. Production should add a CDR service
 * (rasterise-and-rebuild) in front of ClamAV — the integration point is `sanitisePdf`.
 */
function pdfActiveContent(buf) {
    const text = buf.toString('latin1');
    return ACTIVE_PDF_TOKENS.filter((t) => new RegExp(`${t.replace('/', '\\/')}(?![A-Za-z])`).test(text));
}
async function sanitiseImage(buf, kind) {
    if (!kind)
        throw new Error('UNSUPPORTED_FILE_TYPE');
    const sharp = (await Promise.resolve().then(() => __importStar(require('sharp')))).default;
    // Re-encode: drops EXIF/XMP/ICC metadata, embedded payloads and malformed trailers. Limits guard against decompression bombs.
    const img = sharp(buf, { limitInputPixels: 60_000_000, failOn: 'error' }).rotate();
    const meta = await img.metadata();
    if (!meta.width || !meta.height || meta.width < 200 || meta.height < 200)
        throw new Error('IMAGE_TOO_SMALL');
    return kind.ext === 'png' ? img.png({ compressionLevel: 9 }).toBuffer() : img.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
/** ClamAV clamd INSTREAM protocol over TCP. */
function clamScan(host, port, data, timeoutMs = 20_000) {
    return new Promise((resolve) => {
        const sock = new node_net_1.Socket();
        let out = '';
        const done = (r) => { sock.destroy(); resolve(r); };
        sock.setTimeout(timeoutMs, () => done({ status: 'ERROR', detail: 'timeout' }));
        sock.on('error', (e) => done({ status: 'ERROR', detail: e.message }));
        sock.on('data', (d) => (out += d.toString()));
        sock.on('end', () => {
            const t = out.replace(/\0/g, '').trim();
            if (t.endsWith('OK'))
                return resolve({ status: 'CLEAN' });
            if (t.includes('FOUND'))
                return resolve({ status: 'INFECTED', detail: t.replace(/^stream:\s*/, '') });
            resolve({ status: 'ERROR', detail: t || 'empty response' });
        });
        sock.connect(port, host, () => {
            sock.write('zINSTREAM\0');
            const CHUNK = 64 * 1024;
            for (let i = 0; i < data.length; i += CHUNK) {
                const part = data.subarray(i, i + CHUNK);
                const len = Buffer.alloc(4);
                len.writeUInt32BE(part.length);
                sock.write(len);
                sock.write(part);
            }
            sock.write(Buffer.alloc(4)); // zero-length chunk terminates stream
        });
    });
}
//# sourceMappingURL=file-safety.js.map