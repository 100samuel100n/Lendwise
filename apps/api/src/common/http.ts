import { ArgumentsHost, BadRequestException, Catch, ExceptionFilter, HttpException, HttpStatus, Injectable, Logger, PipeTransform } from '@nestjs/common';
import { ZodError, ZodTypeAny } from 'zod';
import type { Response } from 'express';
import type { AuthedRequest } from './types';

export class DomainError extends HttpException {
  constructor(public readonly code: string, message: string, status: number = HttpStatus.UNPROCESSABLE_ENTITY, public readonly extra?: Record<string, unknown>) {
    super({ code, message, ...extra }, status);
  }
}
export const notFound = (what: string) => new DomainError('NOT_FOUND', `${what} not found`, 404);
export const forbidden = (msg = 'You do not have permission to perform this action', code = 'FORBIDDEN') => new DomainError(code, msg, 403);
export const conflict = (code: string, msg: string) => new DomainError(code, msg, 409);

@Injectable()
export class ZodPipe<T extends ZodTypeAny> implements PipeTransform {
  constructor(private readonly schema: T) {}
  transform(value: unknown) {
    const r = this.schema.safeParse(value);
    if (!r.success) throw new DomainError('VALIDATION_FAILED', 'Some fields are invalid', 422, { fields: flatten(r.error) });
    return r.data;
  }
}
export const z$ = <T extends ZodTypeAny>(s: T) => new ZodPipe(s);

function flatten(e: ZodError) {
  return e.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
}

/** Uniform error envelope. Never leaks stack traces, SQL or internal identifiers. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger('Errors');
  catch(ex: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<AuthedRequest>();
    let status = 500;
    let body: Record<string, unknown> = { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' };
    if (ex instanceof HttpException) {
      status = ex.getStatus();
      const r = ex.getResponse();
      body = typeof r === 'string' ? { code: 'ERROR', message: r } : { ...(r as Record<string, unknown>) };
      if (status === 429) body = { code: 'RATE_LIMITED', message: 'Too many requests. Please wait and try again.' };
    } else if (ex instanceof ZodError) {
      status = 422;
      body = { code: 'VALIDATION_FAILED', message: 'Some fields are invalid', fields: flatten(ex) };
    } else {
      this.log.error(`[${req.requestId}] ${(ex as Error)?.message}`, (ex as Error)?.stack);
      try { require('@sentry/node').captureException(ex, { tags: { requestId: req.requestId } }); } catch { /* sentry optional */ }
    }
    delete body.statusCode;
    res.status(status).json({ error: { ...body, requestId: req.requestId } });
  }
}

export function pageParams(q: Record<string, any>, max = 100) {
  const take = Math.min(Math.max(Number(q.limit) || 25, 1), max);
  const page = Math.max(Number(q.page) || 1, 1);
  return { take, skip: (page - 1) * take, page };
}

export function bi(v: bigint | number | null | undefined): bigint {
  return BigInt(v ?? 0);
}
export const num = (v: bigint | number | null | undefined): number => Number(v ?? 0);
export const dec = (v: { toNumber(): number } | number | string | null | undefined): number => (v === null || v === undefined ? 0 : typeof v === 'object' ? v.toNumber() : Number(v));
export const today = (): string => new Date().toISOString().slice(0, 10);
export const toDate = (iso: string): Date => new Date(iso + 'T00:00:00.000Z');
export const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString().slice(0, 10) : null);
export { BadRequestException };
