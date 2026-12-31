import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

/** TB-01 `GET /api/leaves/months` query. */
export class LeaveMonthsQuery {
  /** Years a leave can be in (`LEAVE_MIN_DATE` / `LEAVE_MAX_DATE`). */
  @ApiProperty({
    type: 'integer',
    minimum: 2000,
    maximum: 2100,
    example: 2026,
    description: 'Calendar year.',
  })
  @Matches(/^(20\d{2}|2100)$/, {
    message: 'year must be a year between 2000 and 2100',
  })
  year!: string;
}
