import { Socket } from 'node:net';

export type Detected = { mime: 'application/pdf' | 'image/jpeg' | 'image/png' | 'video/webm' | 'video/mp4'; ext: 'pdf' | 'jpg' | 'png' | 'webm' | 'mp4' } | null


/** Content-type is decided from the file's MAGIC BYTES, never from the client-supplied name or MIME header. */
export function sniff(buf: Buffer): Detected | null {
  if (buf.length > 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (buf.length > 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return { mime: 'video/webm', ext: 'webm' }; // EBML header (WebM)
  if (buf.length > 12 && buf.subarray(4, 8).toString('latin1') === 'ftyp') return { mime: 'video/mp4', ext: 'mp4' }; // iOS Safari records MP4
  return null;
}

const ACTIVE_PDF_TOKENS = ['/JavaScript', '/JS', '/Launch', '/EmbeddedFile', '/OpenAction', '/AA', '/RichMedia', '/XFA', '/SubmitForm', '/GoToR', '/URI'];
/**
 * Basic active-content rejection for PDFs. This is defence-in-depth, NOT full content-disarm-and-reconstruction:
 * objects inside compressed object streams are not visible to a byte scan. Production should add a CDR service
 * (rasterise-and-rebuild) in front of ClamAV — the integration point is `sanitisePdf`.
 */
export function pdfActiveContent(buf: Buffer): string[] {
  const text = buf.toString('latin1');
  return ACTIVE_PDF_TOKENS.filter((t) => new RegExp(`${t.replace('/', '\\/')}(?![A-Za-z])`).test(text));
}

export async function sanitiseImage(buf: Buffer, kind: Detected): Promise<Buffer> {
  if (!kind) throw new Error('UNSUPPORTED_FILE_TYPE');
  const sharp = (await import('sharp')).default;
  // Re-encode: drops EXIF/XMP/ICC metadata, embedded payloads and malformed trailers. Limits guard against decompression bombs.
  const img = sharp(buf, { limitInputPixels: 60_000_000, failOn: 'error' }).rotate();
  const meta = await img.metadata();
  if (!meta.width || !meta.height || meta.width < 200 || meta.height < 200) throw new Error('IMAGE_TOO_SMALL');
  return kind.ext === 'png' ? img.png({ compressionLevel: 9 }).toBuffer() : img.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}


export type ScanResult = { status: 'CLEAN' | 'INFECTED' | 'ERROR'; detail?: string };

/** ClamAV clamd INSTREAM protocol over TCP. */
export function clamScan(host: string, port: number, data: Buffer, timeoutMs = 20_000): Promise<ScanResult> {
  return new Promise((resolve) => {
    const sock = new Socket();
    let out = '';
    const done = (r: ScanResult) => { sock.destroy(); resolve(r); };
    sock.setTimeout(timeoutMs, () => done({ status: 'ERROR', detail: 'timeout' }));
    sock.on('error', (e) => done({ status: 'ERROR', detail: e.message }));
    sock.on('data', (d) => (out += d.toString()));
    sock.on('end', () => {
      const t = out.replace(/\0/g, '').trim();
      if (t.endsWith('OK')) return resolve({ status: 'CLEAN' });
      if (t.includes('FOUND')) return resolve({ status: 'INFECTED', detail: t.replace(/^stream:\s*/, '') });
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