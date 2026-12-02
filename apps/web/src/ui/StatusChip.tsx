import type { ReactNode } from 'react';

/** Status chip tones (design manual §9: pending / approved / rejected / draft). */
export type ChipTone = 'pending' | 'success' | 'danger' | 'neutral';

const TONE_CLASS: Record<ChipTone, string> = {
  pending: 'chip-pending',
  success: 'chip-success',
  danger: 'chip-danger',
  neutral: 'chip-neutral',
};

/** Mono uppercase pill; the text content stays as given (CSS uppercases it). */
export function StatusChip({
  tone,
  children,
}: {
  tone: ChipTone;
  children: ReactNode;
}) {
  return <span className={`chip ${TONE_CLASS[tone]}`}>{children}</span>;
}
