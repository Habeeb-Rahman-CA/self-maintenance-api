declare module '@nestjs/bullmq' {
  import { DynamicModule, Provider, Type } from '@nestjs/common';
  import { Queue } from 'bullmq';

  export interface BullMQModuleOptions {
    connection: {
      host?: string;
      port?: number;
      password?: string;
    };
  }

  export interface RegisterQueueOptions {
    name: string;
  }

  export class BullMQModule {
    static forRoot(options: BullMQModuleOptions): DynamicModule;
    static registerQueue(options: RegisterQueueOptions): DynamicModule;
  }

  export function Process(pattern: string): MethodDecorator;
  export function Processor(pattern: string): ClassDecorator;
  export function InjectQueue(name: string): ParameterDecorator;
}

declare module 'bullmq' {
  export class Queue {
    constructor(name: string, opts?: any);
    add(name: string, data: any, opts?: any): Promise<any>;
  }

  export class Job<T = any> {
    id: string;
    data: T;
    opts: any;
    constructor(id: string, data: T, opts: any);
  }

  export interface WorkerOptions {
    connection?: any;
    concurrency?: number;
    limiter?: any;
  }

  export class Worker {
    constructor(name: string, processor: any, opts?: WorkerOptions);
    async close(): Promise<void>;
    async waitUntilReady(): Promise<void>;
  }

  export const QueueEvents: any;
}
