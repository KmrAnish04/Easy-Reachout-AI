import { Module, Global } from '@nestjs/common';
import { HealthRepository } from './health.repository';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService, HealthRepository],
  exports: [PrismaService, HealthRepository],
})
export class PrismaModule {}
