// builder 글에서 무엇을 보면 그 라이브러리를 넣는가. charts.mjs 가 태그를 쓸 때와 check-doc.mjs 가 태그를 견줄 때 같이 쓴다.
// 플러그인을 더하면 여기 한 줄과 assets/vendor/manifest.json 한 항목이다
// 놓치면 Chart.js 가 그 옵션을 말없이 무시하므로 넉넉하게 잡는다: 플러그인은 그 낱말이 어디든 있으면,
// 형식은 그 이름이 따옴표 안에 있으면 넣는다. 쓰지 않는 라이브러리가 하나 더 실리는 쪽이 기준선이 사라지는 쪽보다 낫다
const key = (k) => new RegExp(`(^|[^\\w$])${k}([^\\w$]|$)`);
const type = (...ts) => new RegExp(`['"\`](${ts.join('|')})['"\`]`);

export const NEEDS = {
  chart: null,   // figure.chart 가 있으면 늘
  datalabels: key('datalabels'),
  annotation: key('annotation'),
  matrix: type('matrix'),
  sankey: type('sankey'),
  treemap: type('treemap'),
  zoom: key('zoom'),
  boxplot: type('boxplot', 'violin'),
  date: type('time', 'timeseries'),
};

export const VENDOR_SRC = '../../assets/vendor/';

// manifest 의 libraries 가운데 이 builder 글이 쓰는 것, manifest 순서로. retired 항목은 이미 발행한 문서가 가리키는 옛 판이라 새로 쓰지 않는다
export function neededLibraries(libraries, builderText) {
  for (const l of libraries) if (!(l.id in NEEDS)) throw new Error(`manifest.json 의 ${l.id} 를 언제 넣는지 scripts/lib/chart-needs.mjs 의 NEEDS 에 없다`);
  return libraries.filter((l) => !l.retired && (NEEDS[l.id] === null || NEEDS[l.id].test(builderText)));
}
