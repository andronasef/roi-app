import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import { GOOGLE_OAUTH_CLIENT } from '../common/google-auth.guard';
import { AdminApiKeysResolver } from './admin-api-keys.resolver';
import { AdminApiKeysService } from './admin-api-keys.service';
import { AdminAuthGuard } from './admin-auth.guard';
import { AdminAuthResolver } from './admin-auth.resolver';
import { AdminAuthService } from './admin-auth.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [
    {
      provide: GOOGLE_OAUTH_CLIENT,
      useFactory: () => new OAuth2Client(),
    },
    AdminAuthService,
    AdminApiKeysService,
    AdminAuthGuard,
    AdminAuthResolver,
    AdminApiKeysResolver,
  ],
  exports: [
    GOOGLE_OAUTH_CLIENT,
    AdminAuthService,
    AdminApiKeysService,
    AdminAuthGuard,
    AdminAuthResolver,
  ],
})
export class AdminAuthModule {}
