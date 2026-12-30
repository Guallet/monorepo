// Must stay first: Sentry instruments the modules that load after it.
import './instrument';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import { Logger } from 'nestjs-pino';
import { version } from './../package.json';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import express from 'express';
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
    // Reject instead of exiting, so that Sentry gets the error of a failed start.
    abortOnError: false,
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
  const docsPath = 'docs';
  app.use(helmet());
  // An app may run the OAuth sign-in in a popup, as Swagger UI does. Helmet's
  // default opener policy on any page or redirect of that flow would cut the
  // popup off from the window that opened it.
  app.use(
    [`/${docsPath}`, '/auth/oauth2/authorize'],
    helmet.crossOriginOpenerPolicy({ policy: 'unsafe-none' }),
  );
  app.use(compression());

  // Configure Swagger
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
    const publicUrl = trimTrailingSlashes(
      process.env.BETTER_AUTH_BASE_URL ?? '',
    );
    const authBaseUrl = `${publicUrl}/auth`;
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
            'OAuth 2.1 authorization code flow with PKCE. Request tokens for the API resource (API_RESOURCE_URL). A token without the matching read scope gets only the id back from write endpoints.',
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
            'Personal access token (gua_pat_...) created in Settings. It needs the same scopes the endpoint lists for oauth2. A token without the matching read scope gets only the id back from write endpoints.',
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
        // By default it is guessed from the page's address, which is wrong when
        // that has no trailing slash. Apps used here must register this URI.
        oauth2RedirectUrl: `${publicUrl}/${docsPath}/oauth2-redirect.html`,
        // Swagger UI runs on the API's origin, so a signed-in browser would
        // add the session cookie to a request that has a token, and the API
        // refuses requests with both. Runs in the browser: no closures.
        requestInterceptor: (request: {
          headers?: Record<string, string>;
          credentials?: string;
        }) => {
          if (request.headers?.Authorization) {
            request.credentials = 'omit';
          }
          return request;
        },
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
