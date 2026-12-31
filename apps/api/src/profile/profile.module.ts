import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProfileFactsController } from './profile-facts.controller';
import { ProfileFactsRepository } from './profile-facts.repository';
import { ProfileFactsService } from './profile-facts.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [ProfileFactsController],
  providers: [ProfileFactsRepository, ProfileFactsService],
})
export class ProfileModule {}
