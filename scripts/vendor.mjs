#!/usr/bin/env node
// assets/vendor 의 라이브러리 파일을 manifest.json 에 적힌 대로 npm 에서 다시 받는다.
// manifest 가 선언이자 잠금이다: package, version, tarball 안의 path, 받은 파일의 sha256.
// 파일은 저장소에 올린다. 문서는 몇 해 뒤에도 같은 바이트로 그려져야 하고, 화면 검사는 네트워크 없이 돈다.
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HELP = `사용법: node scripts/vendor.mjs [--check | --update]

  (옵션 없음)  manifest 의 package@version 을 npm 에서 받아 path 의 파일을 assets/vendor/<file> 로 쓴다.
               받은 파일의 sha256 이 manifest 와 다르면 쓰지 않고 1 로 끝난다.
  --check      받지 않는다. assets/vendor 의 파일이 manifest 의 sha256 과 같은지, 목록에 없는 파일이 없는지만 본다.
               assets/fonts 의 글꼴도 assets/fonts/manifest.json 과 견준다. 글꼴은 받지 않는다(만든 법은 그 manifest 에).
  --update     version 을 고친 뒤에 쓴다. 받은 파일로 file 이름, bytes, sha256 을 다시 적는다.

버전을 올리는 순서: manifest.json 에서 그 항목을 복사해 옛 항목에 "retired": true 를 적고, 새 항목의 version 을 고친다 →
node scripts/vendor.mjs --update. 이미 발행한 문서는 옛 파일을 가리키므로 옛 항목과 파일은 지우지 않는다.
charts.mjs 는 retired 가 아닌 항목만 새로 쓰고, check-doc 은 옛 문서의 retired 항목도 받아들인다.`;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) { console.log(HELP); process.exit(0); }
const check = args.includes('--check'), update = args.includes('--update');
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'vendor');
const mf = join(dir, 'manifest.json');
const manifest = JSON.parse(readFileSync(mf, 'utf8'));
const sha = (b) => createHash('sha256').update(b).digest('hex');
let bad = 0;
const fail = (m) => { console.error('  ' + m); bad++; };

if (check) {
  for (const l of manifest.libraries) {
    const p = join(dir, l.file);
    if (!existsSync(p)) fail(`${l.file} 이 없다. node scripts/vendor.mjs 로 받는다`);
    else if (sha(readFileSync(p)) !== l.sha256) fail(`${l.file} 의 sha256 이 manifest 와 다르다`);
  }
  const known = new Set(['manifest.json', ...manifest.libraries.map((l) => l.file)]);
  for (const f of readdirSync(dir)) if (!known.has(f)) fail(`${f} 는 manifest 에 없는 파일이다`);
  // article 셸이 부르는 글꼴. 받지 않고 고정본과 견주기만 한다
  const fdir = join(dir, '..', 'fonts'), fonts = JSON.parse(readFileSync(join(fdir, 'manifest.json'), 'utf8')).fonts;
  for (const f of fonts) {
    const p = join(fdir, f.file);
    if (!existsSync(p)) fail(`fonts/${f.file} 이 없다`);
    else if (sha(readFileSync(p)) !== f.sha256) fail(`fonts/${f.file} 의 sha256 이 fonts/manifest.json 과 다르다`);
    const lic = (f.license || '').split(' ')[0];
    if (!lic || !existsSync(join(fdir, lic))) fail(`fonts/${f.file} 의 라이선스 파일(${lic})이 없다`);
  }
  console.log(bad ? `\n${bad}개 위반` : `vendor 파일 ${manifest.libraries.length}개, 글꼴 ${fonts.length}개가 manifest 와 같다`);
  process.exit(bad ? 1 : 0);
}

for (const l of manifest.libraries) {
  const tmp = mkdtempSync(join(tmpdir(), 'vendor-'));
  try {
    // 받은 것은 실행하지 않는다. 설치 스크립트를 돌리지 않고 tarball 에서 파일 하나만 꺼낸다.
    const pack = spawnSync('npm', ['pack', `${l.package}@${l.version}`, '--silent', '--ignore-scripts', '--pack-destination', tmp], { encoding: 'utf8' });
    const tgz = readdirSync(tmp).find((f) => f.endsWith('.tgz'));
    if (pack.status !== 0 || !tgz) { fail(`${l.package}@${l.version} 을 받지 못했다: ${(pack.stderr || '').trim().split('\n').pop()}`); continue; }
    const tar = spawnSync('tar', ['-xzf', join(tmp, tgz), '-C', tmp, `package/${l.path}`], { encoding: 'utf8' });
    if (tar.status !== 0) { fail(`${l.package}@${l.version} 에 ${l.path} 가 없다`); continue; }
    const bytes = readFileSync(join(tmp, 'package', l.path));
    if (/<\/script/i.test(bytes.toString('latin1'))) { fail(`${l.path} 안에 </script 가 있다`); continue; }
    if (update) {
      const file = `${l.id}-${l.version}.min.js`;
      Object.assign(l, { file, bytes: bytes.length, sha256: sha(bytes) });
    } else if (sha(bytes) !== l.sha256) { fail(`${l.package}@${l.version} 의 ${l.path} 가 manifest 의 sha256 과 다르다. 버전을 바꿨으면 --update 로 다시 적는다`); continue; }
    writeFileSync(join(dir, l.file), bytes);
    console.log(`  ${l.file}  ${bytes.length} bytes`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
if (update && !bad) writeFileSync(mf, JSON.stringify(manifest, null, 2) + '\n');
process.exit(bad ? 1 : 0);
