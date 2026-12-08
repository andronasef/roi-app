import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AdminApiKeysService, looksLikeApiKey } from './admin-api-keys.service';
import {
  ADMIN_COOKIE_NAME,
  AdminAuthService,
  type AdminRequest,
  type AdminUser,
} from './admin-auth.service';

function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The API key from `X-Api-Key: roi_…` or `Authorization: Bearer roi_…`, if one was sent. */
export function extractApiKey(req: AdminRequest): string | undefined {
  const headerKey = firstHeader(req.headers?.['x-api-key'])?.trim();
  if (headerKey) {
    return headerKey;
  }
  const auth = firstHeader(req.headers?.authorization);
  const bearer = typeof auth === 'string' ? auth.match(/^Bearer\s+(\S+)\s*$/i)?.[1] : undefined;
  return looksLikeApiKey(bearer) ? bearer : undefined;
}

/**
 * Protects privileged admin GraphQL operations. Accepts either:
 * - a dashboard session: the `x-roi-admin: 1` CSRF header plus a valid allowlisted
 *   `roi_admin_session` cookie (D-02), or
 * - an API key (`X-Api-Key: roi_…` or `Authorization: Bearer roi_…`). Keys are not
 *   ambient browser credentials, so no CSRF header is needed; revoked keys are rejected.
 */
@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly adminAuthService: AdminAuthService,
    private readonly apiKeysService: AdminApiKeysService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = this.extractRequest(context);

    const apiKey = extractApiKey(req);
    if (apiKey) {
      req.adminUser = this.apiKeysService.authenticate(apiKey);
      return true;
    }

    const csrfHeader = firstHeader(req.headers?.['x-roi-admin']);
    if (csrfHeader !== '1') {
      throw new ForbiddenException('CSRF_HEADER_REQUIRED');
    }

    const token = req.cookies?.[ADMIN_COOKIE_NAME];
    if (!token) {
      throw new UnauthorizedException('ADMIN_SESSION_REQUIRED');
    }

    req.adminUser = this.adminAuthService.verifySessionToken(token);
    return true;
  }

  private extractRequest(context: ExecutionContext): AdminRequest {
    if (context.getType<string>() === 'graphql') {
      return GqlExecutionContext.create(context).getContext<{ req: AdminRequest }>().req;
    }
    return context.switchToHttp().getRequest<AdminRequest>();
  }
}

/** For operations reserved to signed-in admins (API-key management): rejects API-key callers. */
export function requireSessionAdmin(user: AdminUser | undefined): AdminUser {
  if (!user) {
    throw new UnauthorizedException('ADMIN_SESSION_REQUIRED');
  }
  if (user.authMethod !== 'session') {
    throw new ForbiddenException('ADMIN_SESSION_REQUIRED_FOR_API_KEYS');
  }
  return user;
}
