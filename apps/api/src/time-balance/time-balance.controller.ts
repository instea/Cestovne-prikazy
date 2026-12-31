import { Controller, Get } from '@nestjs/common';
import type { TimeBalanceDto } from '@leaves/shared/dto';
import { ErrorCode } from '@leaves/shared/enums';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Authenticated } from '../auth/access.decorator';
import { type AuthUser, CurrentUser } from '../auth/auth-user';
import { ApiErrors } from '../docs/api-errors';
import { ApiJsonResponse } from '../docs/api-responses';
import { TimeBalanceService } from './time-balance.service';

/** TB-02: only the caller's own hours, admins too. */
@Authenticated()
@Controller('api/time-balance')
export class TimeBalanceController {
  constructor(private readonly timeBalance: TimeBalanceService) {}

  @Get()
  @ApiTags('summary')
  @ApiOperation({
    summary: 'Own time balance',
    description:
      "The caller's Toggl hours and approved leaves against the working-time " +
      'fund, for last month and the current month. Reads SSO and Toggl live, ' +
      'so it can take several seconds.',
  })
  @ApiJsonResponse(200, 'TimeBalanceDto', { description: 'The balance.' })
  @ApiErrors(
    [503, ErrorCode.SSO_UNAVAILABLE],
    [503, ErrorCode.TOGGL_UNAVAILABLE],
  )
  get(@CurrentUser() user: AuthUser): Promise<TimeBalanceDto> {
    return this.timeBalance.build(user);
  }
}
