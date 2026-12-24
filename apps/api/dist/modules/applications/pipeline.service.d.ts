import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { FraudService } from '../risk-management/fraud.service';
import { ScreeningService } from '../aml-compliance/screening.service';
import { VerificationService } from '../verification/verification.service';
import { CreditService } from '../credit-assessment/credit.service';
import { AffordabilityService } from '../credit-assessment/affordability.service';
import { ProductsService } from '../products/products.service';
import { UnderwritingService } from '../underwriting/underwriting.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
/**
 * Post-submission pipeline. Separate engines produce SEPARATE results (compliance, screening, identity confidence, fraud,
 * credit, affordability) which are only combined by underwriting routing — never collapsed into one opaque score.
 * Any failure of an engine leaves the application in human review; nothing fails open into approval.
 */
export declare class ApplicationPipeline {
    private readonly prisma;
    private readonly audit;
    private readonly fraud;
    private readonly screening;
    private readonly verification;
    private readonly credit;
    private readonly afford;
    private readonly products;
    private readonly uw;
    private readonly notify;
    private readonly rt;
    private readonly log;
    constructor(prisma: PrismaService, audit: AuditService, fraud: FraudService, screening: ScreeningService, verification: VerificationService, credit: CreditService, afford: AffordabilityService, products: ProductsService, uw: UnderwritingService, notify: NotificationService, rt: RealtimePublisher);
    private check;
    private flag;
    run(applicationId: string): Promise<void>;
}
