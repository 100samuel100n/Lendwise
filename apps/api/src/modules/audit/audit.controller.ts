import { Controller, Get, Query } from '@nestjs/common';
import { Audience, AnyPermission, Permissions, Auth, Meta } from '../../common/decorators';
import { AuditService } from './audit.service';
import { pageParams } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

@Audience('STAFF')
@Controller('admin/audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get('events') @Permissions('audit:read')
  async events(@Query() q: any, @Auth() auth: AuthContext, @Meta() meta: RequestMeta) {
    const p = pageParams(q);
    const out = await this.audit.search({ customerId: q.customerId, actorId: q.actorId, event: q.event, resource: q.resource, from: q.from, to: q.to, take: p.take, skip: p.skip });
    await this.audit.record({ event: 'AUDIT_LOG_QUERIED', ...this.audit.fromAuth(auth, meta), resource: 'audit_log', action: 'VIEW', details: { filters: Object.keys(q) } });
    return out;
  }

  @Get('verify-chain') @Permissions('audit:verify')
  verify(@Query('from') from?: string, @Query('limit') limit?: string) {
    return this.audit.verifyChain(BigInt(from ?? 0), Math.min(Number(limit) || 5000, 50_000));
  }
}
