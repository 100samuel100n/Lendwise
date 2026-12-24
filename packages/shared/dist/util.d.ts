export declare const SENSITIVE_KEYS: RegExp;
/** Deep-redact sensitive keys so values never reach logs, audit payloads, analytics or error trackers. */
export declare function redact<T>(input: T, depth?: number): T;
export declare const sleep: (ms: number) => Promise<unknown>;
export declare const isUuid: (s: string) => boolean;
