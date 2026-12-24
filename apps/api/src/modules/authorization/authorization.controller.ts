import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { TwoPersonDecisionSchema, ROLE_DESCRIPTIONS, ROLE_PERMISSIONS, Permission } from '@lending/shared';
import { Audience, Auth, StepUp } from '../../common/decorators';
import { z$ } from '../../common/http';
import { TwoPersonService } from './two-person.service';
import type { AuthContext } from '../../common/types';

const APPROVER_PERMISSION: Record<string, Permission> = {
  IDENTIFIER_REVEAL: 'identifier:reveal', BANK_DETAILS_CHANGE: 'treasury:manage', HIGH_VALUE_DISBURSEMENT: 'disbursement:high_value_authorize',
  LOAN_BALANCE_ADJUSTMENT: 'loan:adjust_balance', LOAN_TERMS_MODIFICATION: 'loan:modify_terms', SENSITIVE_EXPORT: 'report:export_sensitive',
  PRIVILEGED_ROLE_GRANT: 'iam:manage_roles', MARKET_ACTIVATION: 'country:approve_activation', PRODUCT_ACTIVATION: 'product:approve', LEGAL_HOLD_RELEASE: 'privacy:legal_hold',
};

@Audience('STAFF')
@Controller('admin/approvals')
export class AuthorizationController {
  constructor(private readonly twoPerson: TwoPersonService) {}
  @Get('pending') pending(@Auth() auth: AuthContext) {
    // Only requests the caller could actually approve are shown
    return this.twoPerson.pending(auth.user.id).then((rows) => rows.filter((r) => auth.permissions.has(APPROVER_PERMISSION[r.action])));
  }
  @Post(':id/decision') @StepUp()
  decide(@Param('id') id: string, @Body(z$(TwoPersonDecisionSchema)) body: { approve: boolean; comment?: string }, @Auth() auth: AuthContext) {
    return this.twoPerson.pending(auth.user.id).then(async (rows) => {
      const r = rows.find((x) => x.id === id);
      const perm = APPROVER_PERMISSION[r?.action ?? ''] ?? 'iam:manage_roles';
      return this.twoPerson.decide(auth, id, body.approve, perm, body.comment);
    });
  }
  @Get('roles') roles() {
    return Object.keys(ROLE_PERMISSIONS).map((r) => ({ role: r, description: (ROLE_DESCRIPTIONS as any)[r], permissions: (ROLE_PERMISSIONS as any)[r] }));
  }
}
