import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);

  getHello(): string {
    return 'Sample API is running';
  }

  simulateDbQuery(): Promise<{ rows: unknown[]; duration: number }> {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          rows: [{ id: 1, name: 'Alice' }],
          duration: 30,
        });
      }, 30);
    });
  }
}
