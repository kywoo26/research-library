// One document should have one open PR even when separate worktrees choose different fix branches.
export const isDocBranch = (name, slug) => name === `doc/${slug}` || name?.startsWith(`doc/${slug}-fix-`);

export function classifyDocPrs(prs, slug, branch) {
  const related = prs.filter((pr) => isDocBranch(pr.headRefName, slug));
  return {
    current: related.find((pr) => pr.headRefName === branch) || null,
    conflicts: related.filter((pr) => pr.headRefName !== branch),
  };
}

// 원격의 사용자명·인증정보를 PR 본문에 복사하지 않는다.
export function repoUrl(remote) {
  const match = remote.match(/^(?:(?:https?|ssh|git):\/\/(?:[^/@]+@)?([\w.-]+)(?::\d+)?\/|git@([\w.-]+):)([\w.-]+\/[\w.-]+?)\/?$/i);
  if (!match) return null;
  return `https://${(match[1] || match[2]).toLowerCase()}/${match[3].replace(/\.git$/, '')}`;
}

// 이 저장소의 GitHub Pages 프로젝트 경로. PR 번호는 생성 직후에야 정해진다.
export function previewUrl(repo, number) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !Number.isSafeInteger(number) || number < 1) return null;
  const [owner, project] = repo.split('/');
  return `https://${owner.toLowerCase()}.github.io/${project}/preview/${number}/`;
}

export function docPrLinks({ remote, head, slug, ogUrl, publicUrl, number }) {
  const url = repoUrl(remote);
  const lines = [];
  if (url) {
    const blob = `${url}/blob/${head}/research/${slug}/index.html`;
    if (url.startsWith('https://github.com/') && publicUrl === url && /^[a-f0-9]{40}$/.test(head)) {
      const preview = previewUrl(url.slice('https://github.com/'.length), number);
      if (preview) lines.push(`📖 **[머지 전 미리보기](${preview})** · GitHub Pages`);
    }
    lines.push(`📄 [원본 HTML](${blob})`);
  }
  if (ogUrl) lines.push(`🌐 [머지 후 정식 주소](${ogUrl})`);
  return lines.join('  \n');
}
