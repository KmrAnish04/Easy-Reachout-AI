import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule } from '@nestjs/config';
import { PasswordService } from './password.service';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthController } from './auth.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    ConfigModule,
    PassportModule,
    JwtModule.register({}), // Configuration is provided per-operation in AuthService
    PrismaModule,
  ],
  controllers: [AuthController],
  providers: [PasswordService, AuthService, JwtStrategy, JwtAuthGuard],
  exports: [PasswordService, AuthService, JwtAuthGuard],
})
export class AuthModule {}
