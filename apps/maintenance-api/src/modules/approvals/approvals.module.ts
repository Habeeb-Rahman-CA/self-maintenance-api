import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ApprovalsController } from './approvals.controller';
import { ApprovalService } from './approvals.service';

@Module({
  controllers: [ApprovalsController],
  providers: [ApprovalService, PrismaService],
  exports: [ApprovalService],
})
export class ApprovalsModule {}
