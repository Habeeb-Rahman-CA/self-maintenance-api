import { Injectable, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RegisterApplicationRequest } from '@bilet/contracts';
import * as crypto from 'crypto';
import { Prisma } from '@prisma/client';

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterApplicationRequest) {
    const existing = await this.prisma.application.findFirst({
      where: { name: dto.name },
    });

    if (existing) {
      throw new ConflictException(`Application with name "${dto.name}" already exists`);
    }

    const apiKeyRaw = `sk_live_${crypto.randomBytes(32).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(apiKeyRaw).digest('hex');

    const application = await this.prisma.application.create({
      data: {
        name: dto.name,
        description: dto.description,
        environment: dto.environment,
        metadata: (dto.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    const apiKey = await this.prisma.apiKey.create({
      data: {
        applicationId: application.id,
        name: `${dto.name} primary key`,
        keyHash,
      },
    });

    return {
      applicationId: application.id,
      apiKey: apiKeyRaw,
      sdkConfig: {
        endpoint: process.env.SDK_ENDPOINT ?? 'http://localhost:3000/api',
        applicationId: application.id,
        heartbeatIntervalSeconds: 30,
      },
    };
  }

  async findAll() {
    return this.prisma.application.findMany({
      include: {
        _count: {
          select: { instances: true, incidents: true, apiKeys: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const application = await this.prisma.application.findUnique({
      where: { id },
      include: {
        instances: true,
        incidents: {
          orderBy: { firstSeenAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!application) {
      throw new BadRequestException(`Application with id "${id}" not found`);
    }

    return application;
  }
}
