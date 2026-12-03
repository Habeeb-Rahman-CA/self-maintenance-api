import { Module } from '@nestjs/common';
import { TenantAuthGuard } from './tenant.auth.guard';

@Module({
  providers: [TenantAuthGuard],
  exports: [TenantAuthGuard],
})
export class AuthModule {}
