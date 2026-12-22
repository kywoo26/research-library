# 문서 PR을 GitHub Pages에서 미리 읽기

```mermaid
flowchart LR
    A["main의 문서와 공용 파일"] --> B["정식 목록과 문서"]
    C["열린 문서 PR의 최신 커밋"] --> D{"검증 기록과 본문 일치"}
    D -->|통과| E["preview/PR번호/"]
    B --> F["GitHub Pages 배포"]
    E --> F
    G["머지된 PR의 미리보기 링크"] --> H["정식 문서로 이동"]
    H --> F
```

PR 첫 줄의 **머지 전 미리보기**를 열면 된다. 새 커밋을 올려도 주소는 같다.
Actions의 `pages` 배포가 끝나기 전에는 이전 판이 보이거나 처음 생성한 주소가 열리지 않을 수 있다.
**원본 HTML**은 PR 본문을 작성할 때의 커밋에 고정된다.

| 상태 | 미리보기 주소 | 정식 주소와 목록 |
|---|---|---|
| PR을 열거나 갱신함 | `/research-library/preview/<번호>/`에 최신 검증본을 게시 | main의 문서를 유지 |
| 머지함 | PR에 연결한 미리보기에서 정식 문서로 이동 | `/research-library/research/<slug>/`에 반영 |
| 머지 없이 닫음 | 다음 배포에서 제거 | 변경 없음 |

미리보기는 **공개 페이지**다. 목록에서 빼고 `noindex`를 지정해도 누구나 주소로 열 수 있다.
같은 도메인에서 본문의 JavaScript도 실행되므로, PR 브랜치에 쓰기 권한이 있는 사람을 신뢰할 수 있어야 한다.
외부 HTML 미리보기 서비스에는 요청을 보내지 않는다.

## 게시 범위

- Claude Code와 Codex가 함께 쓰는 `scripts/ship.mjs`는 공개 저장소와 push 대상이 일치할 때
  PR 번호로 링크를 만든다. 새 PR은 만든 직후 번호를 읽어 첫 줄을 붙인다.
- `.github/workflows/pages.yml`은 main이 바뀌거나 문서 PR의 `gates` 실행이 끝나면 동작한다.
  PR을 닫을 때는 검사 작업을 생략하고 종료 신호만 보낸다.
  [GitHub의 공개 저장소 기본 보호 정책](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target#default-policy-for-pull_request_target)을 유지한다.
  [workflow_run](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run)으로
  실행이 끝났다는 신호만 받고 실행 코드와 목록은 main에서 가져온다. PR 검사에서 만든 파일을 가져오지 않는다.
  배포 작업에만 Pages 쓰기와 OIDC 권한을 준다.
- `scripts/build-pages.mjs`는 이 공개 저장소 소유자가 같은 저장소에서 main으로 연 `doc/` PR만 읽는다.
  draft도 포함한다. PR의 최신 커밋에서 `run.json`과 해당 문서의 HTML만 읽는다.
  `ship`에 기록한 브랜치, 문서·문체·근거 검사 결과, HTML의 SHA-256이 맞아야 미리보기를 넣는다.
  최신 커밋이 조건을 충족하지 않으면 그 PR의 미리보기를 뺀다. API 장애로 빌드가 실패하면 이전 배포가 유지된다.
- 정식 목록은 배포할 때 main에서 다시 계산한다. `index.yml`은 저장소에 목록 변경을 커밋한다.
  Pages에는 루트 `index.html`, `research/`, `assets/`, `preview/`만 올린다.
  머지 뒤 PR 본문에 해당 미리보기 링크가 있고 정식 문서가 존재하는 동안 이동 페이지를 둔다.

## 설정과 복구

[GitHub Pages 공식 배포 절차](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)를 쓴다.
[deploy-pages의 preview 옵션](https://github.com/actions/deploy-pages#inputs)은 아직 일반 공개 전이어서
정식 사이트 안에 번호별 경로를 만든다.

1. main에 워크플로가 들어가면 먼저 `pages`의 `build`와 산출물을 확인한다. 기존 브랜치 배포 설정에서는 `deploy`가 생략된다.
2. [Settings → Pages → Source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)에서
   GitHub Actions를 선택한다. `github-pages` 환경에서 main 배포가 허용되어 있어야 한다.
3. `gh workflow run pages.yml --ref main`으로 배포한다. 목록, 정식 문서, 미리보기의 파일 로드와
   `meta[name=preview-commit]`이 PR의 최신 SHA와 일치하는지 확인한다. 기존 PR의 미리보기 링크는 그 뒤에 바꾼다.
4. 배포를 되돌릴 때는 Source에서 **Deploy from a branch**를 선택하고 `main`과 `/ (root)`로 복구한다.
   이때 번호별 미리보기는 사라진다. 목록 갱신 커밋은 별도 배포를 요청하지 않으므로 장기 복구 시 기존 `index.yml`도 복원한다.
