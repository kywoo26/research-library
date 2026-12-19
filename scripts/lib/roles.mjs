// 연구 체인의 역할 이름과 모델·effort. hook·판정·check-harness 가 모두 여기서 읽는다.
// 각 harness 의 정의 파일 이름, 모델 줄과 Codex profile 의 matcher 는 check-harness 가 이 표와 맞춰 본다.
export const LENSES = ['lens-numbers', 'lens-reader'];
// plan-review 는 쓰기 전에 계획을 읽는다. lens 가 아니라서 게이트를 통과한 초고를 요구하지 않고, 창을 열지 않는다.
export const REVIEWERS = [...LENSES, 'recheck', 'plan-review'];
// 읽는 동안 보호 파일이 바뀌는지 창이 지켜보는 역할(초고를 읽는 검토).
export const WATCHED = [...LENSES, 'recheck'];
export const ROLES = ['researcher', ...REVIEWERS];

// 저자(researcher)의 모델이 그 run 의 모델이다. 검토 역할과 보조 agent 의 정의에는 모델 줄이 없어서 저자의 것을 물려받는다.
// 한 run 만 바꿀 때는 저자를 띄우는 쪽이 바꾼다(Claude: Agent 호출의 model·effort, Codex: 시작 스크립트의 -m 과
// -c model_reasoning_effort=). 기본 모델은 아래 MODEL 과 해당 harness 의 저자 정의(Claude agent, Codex profile)를 함께 고친다.
// Claude 저자에 모델을 적지 않으면 소유자 세션의 모델을 물려받아 run 마다 등급이 달라진다.
export const MODEL = { claude: 'opus', codex: 'gpt-6.3-astra' };

// 역할마다 effort 를 harness 별로 정한다. 같은 이름이라도 모델마다 생각하는 양이 달라 MODEL 처럼 따로 둔다.
// Opus 5.5 는 medium 이 출발점이다(공식 문서). 원문 대조(lens-numbers, recheck)는 medium 에서 도구 12번에 끝나 함정 둘을
// 놓쳤고 high 에서 66번 읽고 잡아서 high 로 둔다(2026-10-28 실측). 계획과 한 문서 읽기는 medium 이다.
export const EFFORT = {
  claude: { researcher: 'medium', 'lens-numbers': 'high', 'lens-reader': 'medium', recheck: 'high', 'plan-review': 'medium' },
  codex: { researcher: 'high', 'lens-numbers': 'high', 'lens-reader': 'high', recheck: 'high', 'plan-review': 'high' },
};
