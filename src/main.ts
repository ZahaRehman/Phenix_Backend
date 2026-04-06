import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { AppModule } from './app.module';
import helmet from 'helmet';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug', 'verbose'],
  });

  // Configure Socket.IO adapter for WebSocket support
  app.useWebSocketAdapter(new IoAdapter(app));

  const configService = app.get(ConfigService);

  // Security - Configure helmet to allow WebSocket upgrades
  app.use(helmet());

  // CORS - Allow all origins with credentials for WebSocket support
  app.enableCors({
    origin: true, // Allow all origins
    credentials: false, // Required for WebSocket with credentials
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Tenant-Id',
      'Accept',
      'Origin',
      'X-Correlation-Id',
      'Upgrade', // Required for WebSocket
      'Connection', // Required for WebSocket
    ],
    exposedHeaders: ['Authorization', 'X-Correlation-Id'],
    preflightContinue: false,
    optionsSuccessStatus: 204,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // API prefix
  app.setGlobalPrefix('api');

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('Phenix Backend API')
    .setDescription(
      'Agentic Insurance AI System - Backend API. All protected endpoints require: (1) X-Tenant-Id header with tenant slug, (2) Authorization: Bearer <token> header with valid Keycloak JWT token.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter Keycloak JWT token obtained from /api/auth/login endpoint',
        in: 'header',
      },
      'JWT-auth',
    )
    .addTag('auth', 'Authentication & Authorization')
    .addTag('claims', 'Insurance Claims')
    .addTag('evidence', 'Evidence Management')
    .addTag('voice', 'Voice & Conversations')
    .addTag('upload', 'File Upload (No Auth)')
    .addTag('agents', 'AI Agents')
    .addTag('admin', 'Admin & Monitoring')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = configService.get('PORT') || 3000;
  await app.listen(port);

  console.log(`🚀 Application is running on: http://localhost:${port}`);
  console.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
}

bootstrap();
