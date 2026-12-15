import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
  app.enableCors({
    origin:
      corsOrigin.trim() === '*'
        ? true
        : corsOrigin.split(',').map((o) => o.trim().replace(/\/+$/, '')),
    credentials: true,
  });

  const uploadsDir = resolve(process.cwd(), 'uploads');
  mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/uploads/' });

  const frontendCandidates = [
    resolve(process.cwd(), '../frontend/dist'),
    resolve(process.cwd(), 'frontend/dist'),
  ];
  const frontendDist = frontendCandidates.find((dir) =>
    existsSync(join(dir, 'index.html')),
  );

  if (frontendDist) {
    app.useStaticAssets(frontendDist);
    const expressApp = app.getHttpAdapter().getInstance();
    expressApp.use((req: Request, res: Response, next: NextFunction) => {
      if (
        req.method === 'GET' &&
        !req.path.startsWith('/api') &&
        !req.path.startsWith('/uploads')
      ) {
        res.sendFile(join(frontendDist, 'index.html'));
        return;
      }
      next();
    });
  }

  const port = Number(process.env.PORT ?? '3000');
  await app.listen(port);
  console.log(`LOCALLOOP NestJS API listening on http://localhost:${port}`);
}

void bootstrap();
