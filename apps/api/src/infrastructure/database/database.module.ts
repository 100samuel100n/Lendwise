import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { VaultPrismaService } from './vault-prisma.service';

@Global()
@Module({ providers: [PrismaService, VaultPrismaService], exports: [PrismaService, VaultPrismaService] })
export class DatabaseModule {}
