// Version helpers only. The old "check GitHub Releases for a newer upstream
// version" flow was removed (de-branded, self-contained build): the orphan
// update API route is gone and nothing calls out to api.github.com anymore.
// parseVersion/compareVersions are still used by check-content-and-schedule.ts.

export function parseVersion(value: string): [number, number, number] | null {
  const match = value.trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

export function compareVersions(left: string, right: string): number {
  const a = parseVersion(left);
  const b = parseVersion(right);
  if (!a || !b) return 0;
  for (let index = 0; index < 3; index++) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1;
  }
  return 0;
}
