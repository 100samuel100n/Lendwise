import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './infrastructure/database/database.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { EncryptionModule } from './infrastructure/encryption/encryption.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { QueueModule } from './infrastructure/queue/queue.module';
import { RealtimeModule } from './infrastructure/realtime/realtime.module';
import { MonitoringModule } from './infrastructure/monitoring/monitoring.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthorizationModule } from './modules/authorization/authorization.module';
import { NotificationModule } from './modules/notifications/notification.module';
import { AuthModule } from './modules/authentication/auth.module';
import { IdentityModule } from './modules/identity/identity.module';
import { DocumentModule } from './modules/documents/document.module';
import { RegulatoryConfigModule } from './modules/regulatory-config/regulatory.module';
import { ProductsModule } from './modules/products/products.module';
import { CustomersModule } from './modules/customers/customers.module';
import { AgreementsModule } from './modules/agreements/agreements.module';
import { VerificationModule } from './modules/verification/verification.module';
import { RiskModule } from './modules/risk-management/risk.module';
import { CreditModule } from './modules/credit-assessment/credit.module';
import { AmlModule } from './modules/aml-compliance/aml.module';
import { ApplicationsModule } from './modules/applications/applications.module';
import { UnderwritingModule } from './modules/underwriting/underwriting.module';
import { AccountingModule } from './modules/accounting/accounting.module';
import { TreasuryModule } from './modules/treasury/treasury.module';
import { LoanOriginationModule } from './modules/loan-origination/origination.module';
import { RepaymentModule } from './modules/repayment/payments.module';
import { CollectionsModule } from './modules/collections/collections.module';
import { PrivacyModule } from './modules/privacy/privacy.module';
import { ComplaintsModule } from './modules/complaints/complaints.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { GovernanceModule } from './modules/governance/governance.module';
import { CreditExtensionsModule } from './modules/credit-extensions/credit-extensions.module';
import { AutosaveModule } from './modules/autosave/autosave.module';

/** Everything both the HTTP API and the background worker need (modular monolith; modules are separately deployable via the worker/API split). */
export const FEATURE_MODULES = [
  ConfigModule, DatabaseModule, RedisModule, EncryptionModule, StorageModule, QueueModule, RealtimeModule, MonitoringModule, IntegrationsModule,
  AuditModule, AuthorizationModule, NotificationModule, AuthModule, IdentityModule, DocumentModule, RegulatoryConfigModule, ProductsModule, CustomersModule, AgreementsModule,
  VerificationModule, RiskModule, CreditModule, AmlModule, ApplicationsModule, UnderwritingModule, AccountingModule, TreasuryModule, LoanOriginationModule, RepaymentModule,
  CollectionsModule, PrivacyModule, ComplaintsModule, MessagingModule, ReportingModule, GovernanceModule, CreditExtensionsModule, AutosaveModule,
];
