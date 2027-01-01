import Clarity from '@microsoft/clarity';

export const DEFAULT_CLARITY_PROJECT_ID = '102d897n95h';

const CLARITY_PROJECT_ID_PATTERN = /^[a-z0-9]{6,32}$/i;
const ALLOWED_ROLES = new Set(['guest', 'parent', 'student']);

let initializedProjectId: string | null = null;
let lastTrackedPage: string | null = null;

export function isValidClarityProjectId(value: string | null | undefined): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return CLARITY_PROJECT_ID_PATTERN.test(trimmed);
}

export function isLocalHostname(hostname: string | null | undefined): boolean {
  if (!hostname) return true;
  const host = hostname.trim().toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local')
  );
}

export function shouldActivateClarity(params: {
  projectId: string | null | undefined;
  isProd: boolean;
  hostname: string | null | undefined;
  enableInDev?: boolean;
}): boolean {
  if (!isValidClarityProjectId(params.projectId)) return false;
  if (params.enableInDev) return true;
  return params.isProd && !isLocalHostname(params.hostname);
}

/**
 * Strips query parameters and hashes so private tokens, IDs, or personal values
 * are never attached to Clarity custom page tags.
 */
export function sanitizeClarityPagePath(rawPath: string | null | undefined): string {
  if (typeof rawPath !== 'string') return '/';
  const withoutQuery = rawPath.split('?')[0]?.split('#')[0]?.trim() ?? '/';
  if (!withoutQuery) return '/';
  const normalized = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  const cleaned = normalized.replace(/\/+/g, '/');
  return cleaned.length > 80 ? cleaned.slice(0, 80) : cleaned;
}

export function initClarity(): boolean {
  if (typeof window === 'undefined') return false;
  if (initializedProjectId) return true;

  const env = import.meta.env;
  const candidateId = (env.VITE_CLARITY_PROJECT_ID || DEFAULT_CLARITY_PROJECT_ID).trim();
  const enableInDev = env.VITE_CLARITY_ENABLE_DEV === 'true';

  if (
    !shouldActivateClarity({
      projectId: candidateId,
      isProd: Boolean(env.PROD),
      hostname: window.location.hostname,
      enableInDev,
    })
  ) {
    return false;
  }

  try {
    Clarity.init(candidateId);
    initializedProjectId = candidateId;
    return true;
  } catch {
    return false;
  }
}

export function trackClarityPage(
  pagePath: string,
  role: 'guest' | 'parent' | 'student' = 'guest',
): void {
  if (typeof window === 'undefined') return;
  if (!initializedProjectId) return;

  const safePath = sanitizeClarityPagePath(pagePath);
  const safeRole = ALLOWED_ROLES.has(role) ? role : 'guest';

  try {
    Clarity.setTag('page_path', safePath);
    Clarity.setTag('user_role', safeRole);

    if (lastTrackedPage !== safePath) {
      lastTrackedPage = safePath;
      Clarity.event(`page_view:${safePath}`);
    }
  } catch {
    // Analytics must never interrupt user flows
  }
}
