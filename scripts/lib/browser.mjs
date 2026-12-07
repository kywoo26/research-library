// render.mjs 와 begin.mjs 가 함께 쓰는 브라우저. Playwright 가 받아 둔 chrome-headless-shell 중 마지막 것을 고른다.
import { execSync, spawnSync } from 'node:child_process';

export const findShell = () => {
  try { return execSync('find ~/.cache/ms-playwright -name chrome-headless-shell -type f 2>/dev/null | sort | tail -1').toString().trim(); } catch { return ''; }
};

// 파일이 있는 것과 실행되는 것은 다르다(공유 라이브러리가 없으면 파일은 있어도 뜨지 않는다). 한 번 띄워 빈 페이지를 받아 본다.
// 되면 null, 안 되면 그 이유(stderr 의 끝 줄들)를 돌려준다.
export const probeShell = (shell = findShell()) => {
  if (!shell) return 'chrome-headless-shell 을 찾지 못했다(npx playwright install chromium)';
  const r = spawnSync(shell, ['--no-sandbox', '--dump-dom', 'about:blank'], { encoding: 'utf8', timeout: 30000 });
  if (r.status === 0 && /<html/i.test(r.stdout || '')) return null;
  const why = r.error?.code === 'ETIMEDOUT' ? '30초 안에 끝나지 않았다' : r.error ? r.error.message : `exit ${r.status ?? r.signal}`;
  const tail = (r.stderr || '').trim().split('\n').slice(-5).join('\n');
  return `${shell} 가 뜨지 않았다(${why})${tail ? `\n${tail}` : ''}`;
};
