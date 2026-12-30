import type { HelpRequestRecord, HelpRequestStatus } from '../services/communicationService';
import type { AccountRole } from './linkCodes';

export type HelpRequestFilter = 'all' | 'open' | 'answered';

export const ACTIVE_HELP_REQUEST_STATUSES: readonly Exclude<HelpRequestStatus, 'resolved'>[] = [
  'open',
  'answered',
];

/**
 * A help request stays active indefinitely regardless of elapsed time.
 * It only leaves the active list once explicitly marked 'resolved' («تمت المساعدة»).
 */
export function isHelpRequestActive(req: Pick<HelpRequestRecord, 'status'>): boolean {
  return req.status !== 'resolved';
}

export function sortHelpRequestsDesc<T extends Pick<HelpRequestRecord, 'createdAtMs' | 'updatedAtMs' | 'id'>>(
  requests: readonly T[],
): T[] {
  return [...requests].sort((a, b) => {
    if (b.createdAtMs !== a.createdAtMs) {
      return b.createdAtMs - a.createdAtMs;
    }
    if (b.updatedAtMs !== a.updatedAtMs) {
      return b.updatedAtMs - a.updatedAtMs;
    }
    return a.id.localeCompare(b.id);
  });
}

export function filterActiveHelpRequests<T extends HelpRequestRecord>(
  requests: readonly T[],
  filter: HelpRequestFilter = 'all',
): T[] {
  const active = requests.filter((req) => {
    if (!isHelpRequestActive(req)) return false;
    if (filter === 'all') return true;
    return req.status === filter;
  });
  return sortHelpRequestsDesc(active);
}

export function canUserCompleteHelpRequest(
  req: Pick<HelpRequestRecord, 'status' | 'parentUid' | 'studentUid'>,
  role: AccountRole,
  userUid: string,
): boolean {
  if (!isHelpRequestActive(req)) return false;
  if (!userUid) return false;
  if (role === 'parent') {
    return req.parentUid === userUid;
  }
  return req.studentUid === userUid;
}

export function applyHelpRequestCompleted<T extends HelpRequestRecord>(
  requests: readonly T[],
  params: {
    requestId: string;
    completedByUid: string;
    completedByRole: AccountRole;
    nowMs?: number;
  },
): T[] {
  const nowMs = params.nowMs ?? Date.now();
  return requests.map((item) =>
    item.id === params.requestId
      ? {
          ...item,
          status: 'resolved',
          resolvedAtMs: nowMs,
          resolvedByUid: params.completedByUid,
          resolvedByRole: params.completedByRole,
          updatedAtMs: nowMs,
        }
      : item,
  );
}
