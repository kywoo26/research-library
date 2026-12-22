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

export function docPrLinks({ remote, head, slug, ogUrl, publicUrl }) {
  const url = repoUrl(remote);
  const lines = [];
  if (url) {
    const blob = `${url}/blob/${head}/research/${slug}/index.html`;
    if (url.startsWith('https://github.com/') && publicUrl === url && /^[a-f0-9]{40}$/.test(head)) {
      lines.push(`📖 **[머지 전 미리보기](https://htmlpreview.github.io/?${blob})** · 외부 HTML Preview`);
    }
    lines.push(`📄 [원본 HTML](${blob})`);
  }
  if (ogUrl) lines.push(`🌐 [머지 후 정식 주소](${ogUrl})`);
  return lines.join('  \n');
}
