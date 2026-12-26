import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import { Logger } from 'nestjs-pino';
import { version } from './../package.json';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import express from 'express';
import { ObserveInstrument } from './observe';
import { API_SCOPE_DESCRIPTIONS } from './auth/api-scopes';
import {
  OAUTH2_SECURITY_SCHEME,
  PERSONAL_TOKEN_SECURITY_SCHEME,
} from './auth/api-scopes.decorator';
import { trimTrailingSlashes } from './configuration';
import { addIdempotencyKeyHeader } from './openapi/idempotency-key-header';

const isProduction = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: isProduction,
    instrument: ObserveInstrument,
    // Disable bodyParser because Better-Auth.
    // Don't worry, the library will automatically re-add the default body parsers.
    // bodyParser: false,
  });
  if (isProduction) {
    app.useLogger(app.get(Logger));
  }

  // Configure EXPRESS server
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Global validation pipe — strips unknown fields and rejects invalid payloads
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // CORS
  const allowedOriginsRawValue = process.env.ALLOWED_CORS_ORIGINS ?? '';
  const allowedOrigins = allowedOriginsRawValue.split(',');

  app.enableCors({
    origin: allowedOrigins,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });
  app.use(helmet());
  app.use(compression());

  // Configure Swagger
  const docsPath = 'docs';
  configureSwagger(app, docsPath);

  // Start server
  console.log('Starting server...');
  const port = process.env.PORT ?? 5000;
  await app.listen(port);
  console.log(`Guallet is running on PORT: ${port}`);
  console.log(`Version:  ${version}`);
  console.log(
    `Visit:  ${await app.getUrl()}/${docsPath} to open the Swagger documentation`,
  );
}

const configureSwagger = (app: INestApplication, docsPath: string) => {
  try {
    const authBaseUrl = `${trimTrailingSlashes(process.env.BETTER_AUTH_BASE_URL ?? '')}/auth`;
    const openApiConfig = new DocumentBuilder()
      .setTitle('Guallet API')
      .setDescription('Personal finance manager')
      .setVersion(version)
      .addBearerAuth()
      // External apps: endpoints marked @ApiScopes accept these tokens.
      .addOAuth2(
        {
          type: 'oauth2',
          description:
            'OAuth 2.1 authorization code flow with PKCE. Request tokens for the API resource (API_RESOURCE_URL).',
          flows: {
            authorizationCode: {
              authorizationUrl: `${authBaseUrl}/oauth2/authorize`,
              tokenUrl: `${authBaseUrl}/oauth2/token`,
              refreshUrl: `${authBaseUrl}/oauth2/token`,
              scopes: {
                ...API_SCOPE_DESCRIPTIONS,
                profile: 'Read your name and profile picture',
                email: 'Read your email address',
                offline_access: 'Stay connected when you are away',
              },
            },
          },
        },
        OAUTH2_SECURITY_SCHEME,
      )
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          description:
            'Personal access token (gua_pat_...) created in Settings. It needs the same scopes the endpoint lists for oauth2.',
        },
        PERSONAL_TOKEN_SECURITY_SCHEME,
      )
      .build();
    const document = addIdempotencyKeyHeader(
      SwaggerModule.createDocument(app, openApiConfig),
    );
    const apiResourceUrl = process.env.API_RESOURCE_URL;
    SwaggerModule.setup(docsPath, app, document, {
      swaggerOptions: {
        // The authorization server requires PKCE, and tokens for this API
        // need its resource. The code exchange reuses the resource that the
        // authorize request named.
        initOAuth: {
          usePkceWithAuthorizationCodeGrant: true,
          ...(apiResourceUrl
            ? { additionalQueryStringParams: { resource: apiResourceUrl } }
            : {}),
        },
      },
    });
  } catch (error) {
    console.error('Error setting up Swagger:', error);
  }
};

void bootstrap();
