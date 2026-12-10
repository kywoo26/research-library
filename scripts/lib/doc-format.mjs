// 문서의 형식 표시와 article 장 이름을 읽는다. check-doc, render, restamp, ship 이 같은 판독을 쓴다.
// 주석·script·style 안의 글은 문서가 아니다. 형식은 실제 루트 요소(<html>)의 data-format 에서만 읽는다.

export function stripCode(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
}

// 문자 참조. 덮는 범위: HTML 4 의 이름 참조 252개(Python html.entities.name2codepoint 와 같은 목록)와 &apos;, 그리고 숫자 참조 전부.
// 숫자 참조는 HTML 규칙대로 푼다: 0·대리 쌍 영역·U+10FFFF 너머는 U+FFFD, 0x80–0x9F 는 windows-1252 의 글자.
// 이 목록 밖의 이름(HTML5 에만 있는 이름)과 세미콜론 없는 참조는 풀지 않고 그대로 둔다.
const NAMED = Object.fromEntries('AElig:198,Aacute:193,Acirc:194,Agrave:192,Alpha:913,Aring:197,Atilde:195,Auml:196,Beta:914,Ccedil:199,Chi:935,Dagger:8225,Delta:916,ETH:208,Eacute:201,Ecirc:202,Egrave:200,Epsilon:917,Eta:919,Euml:203,Gamma:915,Iacute:205,Icirc:206,Igrave:204,Iota:921,Iuml:207,Kappa:922,Lambda:923,Mu:924,Ntilde:209,Nu:925,OElig:338,Oacute:211,Ocirc:212,Ograve:210,Omega:937,Omicron:927,Oslash:216,Otilde:213,Ouml:214,Phi:934,Pi:928,Prime:8243,Psi:936,Rho:929,Scaron:352,Sigma:931,THORN:222,Tau:932,Theta:920,Uacute:218,Ucirc:219,Ugrave:217,Upsilon:933,Uuml:220,Xi:926,Yacute:221,Yuml:376,Zeta:918,aacute:225,acirc:226,acute:180,aelig:230,agrave:224,alefsym:8501,alpha:945,amp:38,and:8743,ang:8736,aring:229,asymp:8776,atilde:227,auml:228,bdquo:8222,beta:946,brvbar:166,bull:8226,cap:8745,ccedil:231,cedil:184,cent:162,chi:967,circ:710,clubs:9827,cong:8773,copy:169,crarr:8629,cup:8746,curren:164,dArr:8659,dagger:8224,darr:8595,deg:176,delta:948,diams:9830,divide:247,eacute:233,ecirc:234,egrave:232,empty:8709,emsp:8195,ensp:8194,epsilon:949,equiv:8801,eta:951,eth:240,euml:235,euro:8364,exist:8707,fnof:402,forall:8704,frac12:189,frac14:188,frac34:190,frasl:8260,gamma:947,ge:8805,gt:62,hArr:8660,harr:8596,hearts:9829,hellip:8230,iacute:237,icirc:238,iexcl:161,igrave:236,image:8465,infin:8734,int:8747,iota:953,iquest:191,isin:8712,iuml:239,kappa:954,lArr:8656,lambda:955,lang:9001,laquo:171,larr:8592,lceil:8968,ldquo:8220,le:8804,lfloor:8970,lowast:8727,loz:9674,lrm:8206,lsaquo:8249,lsquo:8216,lt:60,macr:175,mdash:8212,micro:181,middot:183,minus:8722,mu:956,nabla:8711,nbsp:160,ndash:8211,ne:8800,ni:8715,not:172,notin:8713,nsub:8836,ntilde:241,nu:957,oacute:243,ocirc:244,oelig:339,ograve:242,oline:8254,omega:969,omicron:959,oplus:8853,or:8744,ordf:170,ordm:186,oslash:248,otilde:245,otimes:8855,ouml:246,para:182,part:8706,permil:8240,perp:8869,phi:966,pi:960,piv:982,plusmn:177,pound:163,prime:8242,prod:8719,prop:8733,psi:968,quot:34,rArr:8658,radic:8730,rang:9002,raquo:187,rarr:8594,rceil:8969,rdquo:8221,real:8476,reg:174,rfloor:8971,rho:961,rlm:8207,rsaquo:8250,rsquo:8217,sbquo:8218,scaron:353,sdot:8901,sect:167,shy:173,sigma:963,sigmaf:962,sim:8764,spades:9824,sub:8834,sube:8838,sum:8721,sup:8835,sup1:185,sup2:178,sup3:179,supe:8839,szlig:223,tau:964,there4:8756,theta:952,thetasym:977,thinsp:8201,thorn:254,tilde:732,times:215,trade:8482,uArr:8657,uacute:250,uarr:8593,ucirc:251,ugrave:249,uml:168,upsih:978,upsilon:965,uuml:252,weierp:8472,xi:958,yacute:253,yen:165,yuml:255,zeta:950,zwj:8205,zwnj:8204,apos:39'.split(',').map((x) => { const [k, v] = x.split(':'); return [k, String.fromCodePoint(+v)]; }));
const C1 = Object.fromEntries('128:8364,130:8218,131:402,132:8222,133:8230,134:8224,135:8225,136:710,137:8240,138:352,139:8249,140:338,142:381,145:8216,146:8217,147:8220,148:8221,149:8226,150:8211,151:8212,152:732,153:8482,154:353,155:8250,156:339,158:382,159:376'.split(',').map((x) => x.split(':').map(Number)));
const fromNumber = (n) => {
  if (!Number.isFinite(n) || n === 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) return '\ufffd';
  return String.fromCodePoint(C1[n] ?? n);
};
export const decodeEntities = (t) => String(t || '').replace(/&(#[xX][0-9a-fA-F]+|#\d+|[A-Za-z][A-Za-z0-9]*);/g, (m, e) => {
  if (e[0] === '#') return fromNumber(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return NAMED[e] ?? m;
});
export const textOf = (h) => decodeEntities(String(h || '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

// 'article' | 'board' | null. 주석 안의 <html …> 이나 본문 글자는 보지 않는다
export function docFormat(html) {
  const m = /<html\b([^>]*)>/i.exec(stripCode(html));
  if (!m) return null;
  const f = /(?:^|\s)data-format=["'](board|article)["']/i.exec(m[1]);
  return f ? f[1].toLowerCase() : null;
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
// 태그 깊이를 세어 한 단계 아래 요소를 나눈다
export function childrenOf(html) {
  const out = [], re = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*?)(\/?)>/g;
  let depth = 0, cur = null, m;
  while ((m = re.exec(html))) {
    const [, close, raw, attrs, self] = m, tag = raw.toLowerCase();
    if (VOID.has(tag) || self === '/') { if (depth === 0) out.push({ tag, attrs, inner: '', index: m.index }); continue; }
    if (!close) { if (depth === 0) cur = { tag, attrs, index: m.index, from: re.lastIndex }; depth++; }
    else if (depth > 0) { depth--; if (depth === 0 && cur) { cur.inner = html.slice(cur.from, m.index); cur.end = re.lastIndex; out.push(cur); cur = null; } }
  }
  return out;
}
export const classesOf = (attrs) => ((/(?:^|\s)class=["']([^"']*)["']/.exec(attrs || '') || [])[1] || '').split(/\s+/).filter(Boolean);

// article 의 장: <main> 의 직계 section.chapter 와 그 직계 h2 의 화면 글자(주석 제거, entity 해석)
const findTag = (html, tag) => { for (const e of childrenOf(html)) { if (e.tag === tag) return e; const f = e.inner && findTag(e.inner, tag); if (f) return f; } return null; };
export function articleChapters(html) {
  const main = findTag(stripCode(html), 'main');
  if (!main) return [];
  return childrenOf(main.inner).filter((e) => e.tag === 'section' && classesOf(e.attrs).includes('chapter')).map((s) => {
    const h2 = childrenOf(s.inner).find((e) => e.tag === 'h2');
    return { classes: classesOf(s.attrs), id: (/(?:^|\s)id=["']([^"']*)["']/.exec(s.attrs) || [])[1] || null, title: h2 ? textOf(h2.inner) : '', inner: s.inner };
  });
}
