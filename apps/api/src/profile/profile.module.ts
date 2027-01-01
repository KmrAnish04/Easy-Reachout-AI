import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProfileFactsController } from './profile-facts.controller';
import { ProfileFactsRepository } from './profile-facts.repository';
import { ProfileFactsService } from './profile-facts.service';
import { profileListControllers } from './profile-lists.controller';
import { ProfileListsRepository } from './profile-lists.repository';
import { ProfileListsService } from './profile-lists.service';
import { ProfileReader } from './profile-reader';
import { ProfileReaderController } from './profile-reader.controller';
import { ProfileReaderRepository } from './profile-reader.repository';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    ProfileReaderController,
    ProfileFactsController,
    ...profileListControllers,
  ],
  providers: [
    ProfileFactsRepository,
    ProfileFactsService,
    ProfileListsRepository,
    ProfileListsService,
    ProfileReaderRepository,
    ProfileReader,
  ],
})
export class ProfileModule {}
