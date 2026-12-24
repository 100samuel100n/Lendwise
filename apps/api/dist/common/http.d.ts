import { ArgumentsHost, BadRequestException, ExceptionFilter, HttpException, PipeTransform } from '@nestjs/common';
import { ZodTypeAny } from 'zod';
export declare class DomainError extends HttpException {
    readonly code: string;
    readonly extra?: Record<string, unknown> | undefined;
    constructor(code: string, message: string, status?: number, extra?: Record<string, unknown> | undefined);
}
export declare const notFound: (what: string) => DomainError;
export declare const forbidden: (msg?: string, code?: string) => DomainError;
export declare const conflict: (code: string, msg: string) => DomainError;
export declare class ZodPipe<T extends ZodTypeAny> implements PipeTransform {
    private readonly schema;
    constructor(schema: T);
    transform(value: unknown): any;
}
export declare const z$: <T extends ZodTypeAny>(s: T) => ZodPipe<T>;
/** Uniform error envelope. Never leaks stack traces, SQL or internal identifiers. */
export declare class AllExceptionsFilter implements ExceptionFilter {
    private readonly log;
    catch(ex: unknown, host: ArgumentsHost): void;
}
export declare function pageParams(q: Record<string, any>, max?: number): {
    take: number;
    skip: number;
    page: number;
};
export declare function bi(v: bigint | number | null | undefined): bigint;
export declare const num: (v: bigint | number | null | undefined) => number;
export declare const dec: (v: {
    toNumber(): number;
} | number | string | null | undefined) => number;
export declare const today: () => string;
export declare const toDate: (iso: string) => Date;
export declare const iso: (d: Date | null | undefined) => string | null;
export { BadRequestException };
