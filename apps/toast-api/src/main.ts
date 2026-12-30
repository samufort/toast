import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = configureApp(await NestFactory.create(AppModule));
  const port = Number(app.get(ConfigService).get('PORT', 3000));
  await app.listen(port);
  console.log(`Toast API listening on http://localhost:${port}/api`);
}

void bootstrap();
