import { Body, Controller, Delete, Get, Param, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { Audience, Auth, Meta, Permissions } from '../../common/decorators';
import { DomainError } from '../../common/http';
import { DocumentService } from './document.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RateLimiter } from '../../infrastructure/redis/redis.module';
import type { AuthContext, RequestMeta } from '../../common/types';

const upload = FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });

@Controller()
export class DocumentController {
  constructor(private readonly docs: DocumentService, private readonly prisma: PrismaService, private readonly limiter: RateLimiter) {}

  // ---- customer
  @Audience('CUSTOMER') @Post('me/documents') @UseInterceptors(upload)
  async customerUpload(@UploadedFile() file: Express.Multer.File, @Body() b: { kind: string; applicationId?: string; replaces?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    const rl = await this.limiter.hit(`upload:${a.user.id}`, 150, 3600);
    if (!rl.allowed) throw new DomainError('RATE_LIMITED', 'Too many uploads. Please wait.', 429);
    if (b.applicationId) {
      const app = await this.prisma.application.findFirst({ where: { id: b.applicationId, customerId: a.customerId }, select: { country: true } });
      if (!app) throw new DomainError('NOT_FOUND', 'Application not found', 404);
      return this.docs.upload(a, m, { file, kind: b.kind, ownerCustomerId: a.customerId!, applicationId: b.applicationId, country: app.country, replaces: b.replaces });
    }
    return this.docs.upload(a, m, { file, kind: b.kind, ownerCustomerId: a.customerId!, country: a.user.country ?? 'XX', replaces: b.replaces });
  }
  @Audience('CUSTOMER') @Get('me/documents') myDocs(@Auth() a: AuthContext, @Query() q: any) { return this.docs.list(a, { applicationId: q.applicationId, loanId: q.loanId }); }
  /** body.disposition: 'inline' (default — opens in the browser tab) | 'attachment' (saves to disk) */
  @Audience('CUSTOMER') @Post('me/documents/:id/download-url') myUrl(@Param('id') id: string, @Body() b: { disposition?: 'inline' | 'attachment' }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.docs.issueDownloadToken(a, m, id, { disposition: b?.disposition }); }
  @Audience('CUSTOMER') @Delete('me/documents/:id') myDelete(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.docs.remove(a, m, id); }

  // ---- staff
  @Audience('STAFF') @Permissions('document:read') @Get('admin/documents') staffList(@Auth() a: AuthContext, @Query() q: any) { return this.docs.list(a, { applicationId: q.applicationId, loanId: q.loanId, customerId: q.customerId }); }
  @Audience('STAFF') @Permissions('document:read') @Post('admin/documents/:id/download-url')
  staffUrl(@Param('id') id: string, @Body() b: { reason?: string; disposition?: 'inline' | 'attachment' }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.docs.issueDownloadToken(a, m, id, { reason: b?.reason, disposition: b?.disposition }); }
  /** Permanent, universal delete (storage + every B2 version + key material). Needs document:delete. */
  @Audience('STAFF') @Permissions('document:delete') @Delete('admin/documents/:id')
  staffDelete(@Param('id') id: string, @Body() b: { reason?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.docs.remove(a, m, id, b?.reason); }
  @Audience('STAFF') @Permissions('document:review') @Post('admin/documents/:id/review')
  review(@Param('id') id: string, @Body() b: { accepted: boolean; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.docs.review(a, m, id, !!b.accepted, b.reason ?? '').then(() => ({ ok: true })); }

  // ---- shared download endpoint (token + session + authorization all re-verified)
  @Get(['documents/download/:token', 'admin/documents/download/:token'])
  async download(@Param('token') token: string, @Auth() a: AuthContext, @Meta() m: RequestMeta, @Res() res: Response) {
    const f = await this.docs.download(a, m, token);
    const inline = f.disposition === 'inline';
    // Chrome's built-in PDF viewer renders nothing under a CSP `sandbox`, so PDFs shown inline get a locked-down CSP without it.
    // They are safe to render: PDFs with scripts / embedded content are rejected at upload. Images and video keep the full sandbox.
    const csp = inline && f.mime === 'application/pdf' ? "default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; frame-ancestors 'self'" : "default-src 'none'; sandbox";
    res.set({ 'Content-Type': f.mime, 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${f.filename}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store, max-age=0', 'Content-Security-Policy': csp });
    res.send(f.buffer);
  }
}