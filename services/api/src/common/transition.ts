import { ConflictException } from '@nestjs/common';
import { canTransition } from '@campon/shared';

/**
 * 상태 전이 가드. 허용표(@campon/shared)에 없는 전이는 409 예외.
 * 시뮬레이터·서비스 계층 공통 사용 → "상태기계 위반 0" 보장의 단일 지점.
 */
export function assertTransition<T extends string>(
  table: Record<string, T[]>,
  from: T,
  to: T,
  label = '상태',
): void {
  if (from === to) return;
  if (!canTransition(table, from, to)) {
    throw new ConflictException(
      `${label} 전이 불가: ${from} → ${to}`,
    );
  }
}
