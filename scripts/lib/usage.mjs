// research job 하나가 쓴 토큰과 API 환산 금액. 통계로 쌓아 다음 최적화를 고르는 데 쓴다.
// 역할(researcher, lens-numbers, lens-reader, recheck, 그 밖의 보조 agent)마다 토큰 유형과 금액을 낸다.
// 세는 일은 ccusage(bunx ccusage@latest)가 한다. harness 마다 job 에 속한 기록을 역할별로 고르는 일만 ./usage/<harness>.mjs 가 맡는다.
// 형식: { tokens, usd, roles: { <역할>: { models, input, cache_write, cache_read, output, usd } } }
// 역할 usd 는 ccusage 가 금액을 주지 못하면 null 이고, 그때 합계 usd 도 null 이다. 토큰은 남는다.
// 셀 수 없으면 null 이다(bunx 가 없거나, 기록을 찾지 못했을 때). ship 은 막지 않는다.
import { spawnSync } from 'node:child_process';

const cents = (x) => Math.round(x * 100) / 100;
const fields = { input: 'inputTokens', cache_write: 'cacheCreationTokens', cache_read: 'cacheReadTokens', output: 'outputTokens' };
export const TYPES = Object.keys(fields);
export const count = (x) => Number.isSafeInteger(x) && x >= 0;
export const money = (x) => Number.isFinite(x) && x >= 0;

// 역할별로 합친 뒤 ccusage가 따로 낸 합계와 대조한다. reasoning은 output에 포함된다.
export const fromRoles = (roles, totals = {}) => {
  const rows = Object.values(roles);
  if (!rows.length || !totals || rows.some((r) => !Array.isArray(r.models))) return null;
  let tokens = 0;
  for (const k of TYPES) {
    if (!rows.every((row) => count(row[k]))) return null;
    const sum = rows.reduce((s, row) => s + row[k], 0);
    const expected = totals[fields[k]];
    if (expected !== undefined && sum !== expected) return null;
    tokens += sum;
  }
  if (!count(tokens) || (totals.totalTokens !== undefined && tokens !== totals.totalTokens)) return null;
  // 일부 모델에 단가가 없어도 ccusage는 나머지 금액의 합을 반환한다.
  const known = !totals.unpricedModels?.length && rows.every((row) => money(row.usd));
  const expected = totals.costUSD ?? totals.totalCost;
  let usd = known ? cents(rows.reduce((s, row) => s + row.usd, 0)) : null;
  if (expected !== undefined && (!money(expected) || cents(expected) !== usd)) usd = null;
  // 합계는 반올림 전 금액으로 계산하고 표에 쓸 값만 센트 단위로 남긴다.
  const rounded = Object.entries(roles).map(([role, row]) =>
    [role, { ...row, usd: money(row.usd) ? cents(row.usd) : null }]);
  return { tokens, usd, roles: Object.fromEntries(rounded) };
};

// ccusage claude session(--breakdown) 의 session 하나를 역할 값으로 줄인다.
export const claudeRole = (s) => ({ models: s.modelsUsed || [], input: s.inputTokens, cache_write: s.cacheCreationTokens,
  cache_read: s.cacheReadTokens, output: s.outputTokens,
  usd: s.modelBreakdowns?.some((m) => m.missingPricing) ? null : s.totalCost });

export const ccusage = (args, env = {}) => {
  const r = spawnSync('bunx', ['ccusage@latest', ...args, '--json'], { encoding: 'utf8', timeout: 180000, env: { ...process.env, ...env } });
  if (r.status !== 0) return null;
  try { return JSON.parse(r.stdout); } catch { return null; }
};

export async function jobUsage(harness, root) {
  try { return (await (await import(`./usage/${harness}.mjs`)).default(root)) || null; } catch { return null; }
}

const n = (x) => x.toLocaleString('en-US');
// PR 본문의 표. 역할은 금액이 큰 순서.
export const usageTable = (u) => {
  if (!u) return '셀 수 없었다';
  const $ = (x) => (x == null ? '미확인' : `$${x.toFixed(2)}`);
  const rows = Object.entries(u.roles).sort((a, b) => (b[1].usd ?? -1) - (a[1].usd ?? -1))
    .map(([r, x]) => `| ${r} | ${x.models.join(', ')} | ${TYPES.map((k) => n(x[k])).join(' | ')} | ${$(x.usd)} |`);
  const sum = TYPES.map((k) => n(Object.values(u.roles).reduce((s, x) => s + x[k], 0)));
  return ['| 역할 | 모델 | input | cache write | cache read | output | API 환산 |', '|---|---|---:|---:|---:|---:|---:|',
    ...rows, `| 합계 | | ${sum.join(' | ')} | ${$(u.usd)} |`].join('\n');
};
