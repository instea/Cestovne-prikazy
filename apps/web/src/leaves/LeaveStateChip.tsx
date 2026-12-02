import { LeaveState } from '@leaves/shared/leaves';
import { useTranslation } from 'react-i18next';
import { type ChipTone, StatusChip } from '../ui/StatusChip';

const STATE_TONE: Record<LeaveState, ChipTone> = {
  [LeaveState.PENDING]: 'pending',
  [LeaveState.APPROVED]: 'success',
  [LeaveState.REJECTED]: 'danger',
};

/** Leave state as a status chip (design manual §9 status mapping). */
export function LeaveStateChip({ state }: { state: LeaveState }) {
  const { t } = useTranslation();
  return (
    <StatusChip tone={STATE_TONE[state]}>{t(`leaveState.${state}`)}</StatusChip>
  );
}
