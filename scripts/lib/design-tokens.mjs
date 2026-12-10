// DESIGN.md 의 colors 와 article 셸 :root 의 색 변수를 견준다. check-harness 의 design-tokens 규칙이 쓴다.
// 어긋난 곳마다 문장 하나를 돌려준다. 비면 같다.
const fm = (text) => { const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text || ''); return m ? { head: m[1], body: m[2] } : { head: '', body: text || '' }; };
export function designTokenErrors(design, shell) {
  const out = [];
  const head = fm(design).head, colors = {};
  const sec = /^colors:\n((?:  .*\n?)*)/m.exec(head);
  for (const m of (sec ? sec[1] : '').matchAll(/^  ([a-z0-9-]+):\s*"?(#[0-9a-fA-F]{3,8})"?/gm)) colors[m[1]] = m[2].toLowerCase();
  // 셸 <style> 의 :root 블록을 순서대로 모두 읽는다. 뒤의 선언이 앞을 덮으므로(캐스케이드) 마지막 값을 견준다.
  // 미디어 밖의 :root 는 두 화면 모두에, prefers-color-scheme: dark 안의 :root 는 어두운 화면에만 선언 순서대로 쌓인다.
  // 그래서 어두운 블록 뒤의 공통 :root 는 어두운 값까지 덮는다
  const style = ((/<style>([\s\S]*?)<\/style>/.exec(shell) || [])[1] || '').replace(/\/\*[\s\S]*?\*\//g, '');
  const light = {}, dark = {}, darkOwn = new Set(), stack = [];
  let start = 0;
  for (let k = 0; k < style.length; k++) {
    const c = style[k];
    if (c === '{') { stack.push({ sel: style.slice(start, k).trim(), from: k + 1 }); start = k + 1; }
    else if (c === '}') {
      const top = stack.pop();
      if (top && top.sel === ':root') {
        const both = !stack.length, onlyDark = !both && stack.some((x) => /prefers-color-scheme:\s*dark/i.test(x.sel));
        for (const m of style.slice(top.from, k).matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+)/g)) {
          const v = m[2].trim().toLowerCase();
          if (both) { light[m[1]] = v; dark[m[1]] = v; }
          if (onlyDark) { dark[m[1]] = v; darkOwn.add(m[1]); }
        }
      }
      start = k + 1;
    } else if (c === ';' && !stack.length) start = k + 1;
  }
  const isHex = (v) => /^#[0-9a-f]{3,8}$/.test(v);
  if (!Object.keys(colors).length) out.push('DESIGN.md 앞머리에 colors 가 없다');
  for (const [k, v] of Object.entries(colors)) {
    const dk = k.endsWith('-dark'), name = dk ? k.slice(0, -5) : k, got = (dk ? dark : light)[name];
    if (got !== v) out.push(`DESIGN.md colors.${k} 는 ${v} 인데 셸 ${dk ? '어두운 ' : ''}:root 의 --${name} 는 ${got || '없음'} 이다`);
  }
  for (const [k, v] of Object.entries(light)) if (isHex(v) && !(k in colors)) out.push(`셸 :root 의 --${k}(${v}) 가 DESIGN.md colors 에 없다`);
  for (const [k, v] of Object.entries(dark)) if (darkOwn.has(k) && isHex(v) && !(`${k}-dark` in colors)) out.push(`셸 어두운 :root 의 --${k}(${v}) 가 DESIGN.md colors 에 ${k}-dark 로 없다`);
  return out;
}
