import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
declare const VaultPrismaService_base: new (o?: any) => any;
export declare class VaultPrismaService extends VaultPrismaService_base implements OnModuleInit, OnModuleDestroy {
    [k: string]: any;
    constructor();
    onModuleInit(): Promise<void>;
    onModuleDestroy(): Promise<void>;
}
export {};
