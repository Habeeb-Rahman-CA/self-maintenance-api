import {
  Controller,
  Get,
  Query,
  HttpException,
  HttpStatus,
  Inject,
} from '@nestjs/common';
import { AppService } from './app.service';
import { ApplicationIdentityService } from '@bilet/nestjs-sdk';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Inject(ApplicationIdentityService)
    private readonly identity: ApplicationIdentityService,
  ) {}

  @Get('health')
  health() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      application: this.identity.getIdentity(),
    };
  }

  @Get('users')
  users(@Query() query: Record<string, string>) {
    return {
      users: [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
      ],
      count: 2,
      query,
    };
  }

  @Get('slow')
  async slow() {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ message: 'slow response', duration: 2000 });
      }, 2000);
    });
  }

  @Get('error')
  error() {
    throw new HttpException(
      'Simulated error for monitoring',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }

  @Get('database')
  async database() {
    return {
      query: 'SELECT * FROM users',
      rows: [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
      ],
      duration: 45,
    };
  }
}
