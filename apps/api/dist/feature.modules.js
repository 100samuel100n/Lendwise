"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FEATURE_MODULES = void 0;
const config_module_1 = require("./config/config.module");
const database_module_1 = require("./infrastructure/database/database.module");
const redis_module_1 = require("./infrastructure/redis/redis.module");
const encryption_module_1 = require("./infrastructure/encryption/encryption.module");
const storage_module_1 = require("./infrastructure/storage/storage.module");
const queue_module_1 = require("./infrastructure/queue/queue.module");
const realtime_module_1 = require("./infrastructure/realtime/realtime.module");
const monitoring_module_1 = require("./infrastructure/monitoring/monitoring.module");
const integrations_module_1 = require("./integrations/integrations.module");
const audit_module_1 = require("./modules/audit/audit.module");
const authorization_module_1 = require("./modules/authorization/authorization.module");
const notification_module_1 = require("./modules/notifications/notification.module");
const auth_module_1 = require("./modules/authentication/auth.module");
const identity_module_1 = require("./modules/identity/identity.module");
const document_module_1 = require("./modules/documents/document.module");
const regulatory_module_1 = require("./modules/regulatory-config/regulatory.module");
const products_module_1 = require("./modules/products/products.module");
const customers_module_1 = require("./modules/customers/customers.module");
const agreements_module_1 = require("./modules/agreements/agreements.module");
const verification_module_1 = require("./modules/verification/verification.module");
const risk_module_1 = require("./modules/risk-management/risk.module");
const credit_module_1 = require("./modules/credit-assessment/credit.module");
const aml_module_1 = require("./modules/aml-compliance/aml.module");
const applications_module_1 = require("./modules/applications/applications.module");
const underwriting_module_1 = require("./modules/underwriting/underwriting.module");
const accounting_module_1 = require("./modules/accounting/accounting.module");
const treasury_module_1 = require("./modules/treasury/treasury.module");
const origination_module_1 = require("./modules/loan-origination/origination.module");
const payments_module_1 = require("./modules/repayment/payments.module");
const collections_module_1 = require("./modules/collections/collections.module");
const privacy_module_1 = require("./modules/privacy/privacy.module");
const complaints_module_1 = require("./modules/complaints/complaints.module");
const messaging_module_1 = require("./modules/messaging/messaging.module");
const reporting_module_1 = require("./modules/reporting/reporting.module");
const governance_module_1 = require("./modules/governance/governance.module");
const credit_extensions_module_1 = require("./modules/credit-extensions/credit-extensions.module");
/** Everything both the HTTP API and the background worker need (modular monolith; modules are separately deployable via the worker/API split). */
exports.FEATURE_MODULES = [
    config_module_1.ConfigModule, database_module_1.DatabaseModule, redis_module_1.RedisModule, encryption_module_1.EncryptionModule, storage_module_1.StorageModule, queue_module_1.QueueModule, realtime_module_1.RealtimeModule, monitoring_module_1.MonitoringModule, integrations_module_1.IntegrationsModule,
    audit_module_1.AuditModule, authorization_module_1.AuthorizationModule, notification_module_1.NotificationModule, auth_module_1.AuthModule, identity_module_1.IdentityModule, document_module_1.DocumentModule, regulatory_module_1.RegulatoryConfigModule, products_module_1.ProductsModule, customers_module_1.CustomersModule, agreements_module_1.AgreementsModule,
    verification_module_1.VerificationModule, risk_module_1.RiskModule, credit_module_1.CreditModule, aml_module_1.AmlModule, applications_module_1.ApplicationsModule, underwriting_module_1.UnderwritingModule, accounting_module_1.AccountingModule, treasury_module_1.TreasuryModule, origination_module_1.LoanOriginationModule, payments_module_1.RepaymentModule,
    collections_module_1.CollectionsModule, privacy_module_1.PrivacyModule, complaints_module_1.ComplaintsModule, messaging_module_1.MessagingModule, reporting_module_1.ReportingModule, governance_module_1.GovernanceModule, credit_extensions_module_1.CreditExtensionsModule,
];
//# sourceMappingURL=feature.modules.js.map