import { send } from '@actual-app/core/platform/client/connection';

// iOS can suspend or kill the backend worker of an installed app while it's
// in the background but keep the page. Every request then waits forever (an
// account stays on its loading skeleton) until the app is closed and
// reopened. Reloading the page does that for the user.

const PROBE_TIMEOUT_MS = 4000;
const RELOAD_GUARD_KEY = 'backend-watchdog-reloaded-at';
// Never reload twice in a row: a backend that is down for another reason
// would otherwise loop
const RELOAD_GUARD_MS = 30_000;

async function isBackendResponsive(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>(resolve => {
    timer = setTimeout(() => resolve('timeout'), PROBE_TIMEOUT_MS);
  });
  try {
    // A small local read; an error reply (e.g. no budget open) still proves
    // the backend is answering
    const result = await Promise.race([
      send('accounts-get').catch(() => 'error' as const),
      timeout,
    ]);
    return result !== 'timeout';
  } finally {
    clearTimeout(timer);
  }
}

/** Reloads the page if the backend doesn't answer. Returns whether it did. */
export async function reloadIfBackendDead(): Promise<boolean> {
  if (await isBackendResponsive()) {
    return false;
  }
  const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) ?? 0);
  if (Date.now() - last < RELOAD_GUARD_MS) {
    return false;
  }
  sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  window.location.reload();
  return true;
}
