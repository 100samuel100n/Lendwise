export type Detected = {
    mime: 'application/pdf' | 'image/jpeg' | 'image/png' | 'video/webm' | 'video/mp4';
    ext: 'pdf' | 'jpg' | 'png' | 'webm' | 'mp4';
} | null;
/** Content-type is decided from the file's MAGIC BYTES, never from the client-supplied name or MIME header. */
export declare function sniff(buf: Buffer): Detected | null;
/**
 * Basic active-content rejection for PDFs. This is defence-in-depth, NOT full content-disarm-and-reconstruction:
 * objects inside compressed object streams are not visible to a byte scan. Production should add a CDR service
 * (rasterise-and-rebuild) in front of ClamAV — the integration point is `sanitisePdf`.
 */
export declare function pdfActiveContent(buf: Buffer): string[];
export declare function sanitiseImage(buf: Buffer, kind: Detected): Promise<Buffer>;
export type ScanResult = {
    status: 'CLEAN' | 'INFECTED' | 'ERROR';
    detail?: string;
};
/** ClamAV clamd INSTREAM protocol over TCP. */
export declare function clamScan(host: string, port: number, data: Buffer, timeoutMs?: number): Promise<ScanResult>;
