import { Global, Module } from '@nestjs/common';
import { CONFIG, AppConfig } from '../config/config';
import { BANK_VERIFICATION, CREDIT_BUREAU, IDENTITY_SOURCE, IntegrationGuard, PAYMENT_RAIL, SandboxBankVerification, SandboxCreditBureau, SandboxIdentitySource, SandboxPaymentRail } from './adapters';

/**
 * Adapter selection is by name from config. To add a real provider: implement the port, register it in `registry`,
 * and set e.g. CREDIT_BUREAU_ADAPTER=<name>. Unknown names fail at boot (never silently fall back to sandbox).
 */
function pick<T>(kind: string, name: string, registry: Record<string, T>): T {
  const a = registry[name];
  if (!a) throw new Error(`Unknown ${kind} adapter "${name}". Registered: ${Object.keys(registry).join(', ')}`);
  return a;
}

@Global()
@Module({
  providers: [
    IntegrationGuard, SandboxCreditBureau, SandboxIdentitySource, SandboxBankVerification, SandboxPaymentRail,
    { provide: CREDIT_BUREAU, inject: [CONFIG, SandboxCreditBureau], useFactory: (c: AppConfig, s: SandboxCreditBureau) => pick('credit bureau', c.CREDIT_BUREAU_ADAPTER, { sandbox: s }) },
    { provide: IDENTITY_SOURCE, inject: [CONFIG, SandboxIdentitySource], useFactory: (c: AppConfig, s: SandboxIdentitySource) => pick('identity source', c.IDENTITY_SOURCE_ADAPTER, { sandbox: s }) },
    { provide: BANK_VERIFICATION, inject: [CONFIG, SandboxBankVerification], useFactory: (c: AppConfig, s: SandboxBankVerification) => pick('bank verification', c.BANK_VERIFICATION_ADAPTER, { sandbox: s }) },
    { provide: PAYMENT_RAIL, inject: [CONFIG, SandboxPaymentRail], useFactory: (c: AppConfig, s: SandboxPaymentRail) => pick('payment rail', c.PAYMENT_RAIL_ADAPTER, { sandbox: s }) },
  ],
  exports: [CREDIT_BUREAU, IDENTITY_SOURCE, BANK_VERIFICATION, PAYMENT_RAIL, IntegrationGuard],
})
export class IntegrationsModule {}
