import { Controller, Get } from '@nestjs/common';
import { HealthRepository } from './prisma/health.repository';

@Controller()
export class AppController {
  constructor(private readonly health: HealthRepository) {}

  @Get('health')
  async getHealth(): Promise<{ status: string }> {
    // Verify database connectivity
    await this.health.ping();
    return { status: 'ok' };
  }
}
