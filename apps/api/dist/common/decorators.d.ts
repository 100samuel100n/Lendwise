import type { Permission } from '@lending/shared';
export declare const IS_PUBLIC = "isPublic";
export declare const AUDIENCE = "audience";
export declare const PERMS = "perms";
export declare const ANY_PERMS = "anyPerms";
export declare const STEP_UP = "stepUp";
export declare const Public: () => import("@nestjs/common").CustomDecorator<string>;
export declare const Audience: (a: "CUSTOMER" | "STAFF") => import("@nestjs/common").CustomDecorator<string>;
export declare const Permissions: (...p: Permission[]) => import("@nestjs/common").CustomDecorator<string>;
export declare const AnyPermission: (...p: Permission[]) => import("@nestjs/common").CustomDecorator<string>;
/** Require a recent strong re-authentication (MFA/passkey/OTP) for this action. */
export declare const StepUp: (maxAgeSec?: number) => import("@nestjs/common").CustomDecorator<string>;
export declare const Auth: (...dataOrPipes: unknown[]) => ParameterDecorator;
export declare const Meta: (...dataOrPipes: unknown[]) => ParameterDecorator;
