import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import { Public } from './common/decorators';

@Public()
@Controller('')
export class HealthController {
  @Get('health')
  async health(@Res() res: Response) {
    return res.json({
      status: 'ok',
      message: 'API is running',
      timestamp: new Date().toISOString(),
    });
  }

  @Get('')
  async root(@Res() res: Response) {
    return res.json({
      name: 'Brokerage CRM V1 API',
      version: '0.1.0',
      status: 'running',
      endpoints: {
        health: 'GET /api/health',
        tenants: 'GET /api/tenants/me',
        clients: 'GET /api/clients',
      },
    });
  }
}
