import { Module } from '@nestjs/common';
import { SsoModule } from '../attendance/sso/sso.module';
import { TogglModule } from '../attendance/toggl/toggl.module';
import { LeavesModule } from '../leaves/leaves.module';
import { UsersModule } from '../users/users.module';
import { TimeBalanceController } from './time-balance.controller';
import { TimeBalanceService } from './time-balance.service';

/** TB-02 the caller's working-time balance. */
@Module({
  imports: [SsoModule, TogglModule, UsersModule, LeavesModule],
  controllers: [TimeBalanceController],
  providers: [TimeBalanceService],
})
export class TimeBalanceModule {}
