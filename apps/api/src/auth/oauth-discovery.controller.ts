import { Controller, Get, NotFoundException, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { AllowAnonymous, AuthService } from '@thallesp/nestjs-better-auth';
import {
  oauthProviderAuthServerMetadata,
  oauthProviderOpenIdConfigMetadata,
} from '@better-auth/oauth-provider';
import type { Request, Response } from 'express';

interface OAuthProviderApi {
  getOAuthServerConfig: (...args: unknown[]) => unknown;
  getOpenIdConfig: (...args: unknown[]) => unknown;
}

type MetadataHandler = (
  request: globalThis.Request,
) => Promise<globalThis.Response>;

/**
 * Better Auth is mounted under `/auth`, so its issuer is `<base>/auth`.
 * RFC 8414 and OpenID discovery insert the issuer path after the well-known
 * segment, which places those documents outside the Better Auth handler.
 * This controller serves them at the root so MCP clients can discover the
 * authorization server.
 *
 * These are standard discovery documents, not part of the Guallet REST
 * contract, so they are left out of the OpenAPI document.
 */
@ApiExcludeController()
@AllowAnonymous()
@Controller('.well-known')
export class OAuthDiscoveryController {
  private readonly authServerMetadata?: MetadataHandler;
  private readonly openIdConfigMetadata?: MetadataHandler;

  constructor(authService: AuthService) {
    // The OAuth provider plugin is only registered when MCP is configured,
    // so its endpoints are absent from the statically inferred API type.
    const auth = authService.instance as unknown as {
      api: Partial<OAuthProviderApi>;
    };
    const { getOAuthServerConfig, getOpenIdConfig } = auth.api;

    if (!getOAuthServerConfig || !getOpenIdConfig) {
      return;
    }

    this.authServerMetadata = oauthProviderAuthServerMetadata({
      api: { getOAuthServerConfig },
    });
    this.openIdConfigMetadata = oauthProviderOpenIdConfigMetadata({
      api: { getOpenIdConfig },
    });
  }

  @Get('oauth-authorization-server/auth')
  async getAuthorizationServerMetadata(
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await this.send(this.authServerMetadata, request, response);
  }

  @Get('openid-configuration/auth')
  async getOpenIdConfiguration(
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await this.send(this.openIdConfigMetadata, request, response);
  }

  private async send(
    handler: MetadataHandler | undefined,
    request: Request,
    response: Response,
  ): Promise<void> {
    if (!handler) {
      throw new NotFoundException();
    }

    const url = `${request.protocol}://${request.get('host')}${request.originalUrl}`;
    const metadata = await handler(new globalThis.Request(url));

    metadata.headers.forEach((value, key) => response.setHeader(key, value));
    // Discovery documents are public and fetched by browser-based clients.
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.status(metadata.status).send(await metadata.text());
  }
}
