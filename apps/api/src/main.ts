import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { env } from './common/env.js';
import { configure } from './setup.js';

const app = configure(await NestFactory.create(AppModule));
await app.listen(env.port, '127.0.0.1');
console.log(`API: http://localhost:${env.port}/api`);
