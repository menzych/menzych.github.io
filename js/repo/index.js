window.RepoPage = (function () {
  let initialized = false;
  let repoFullName = '';
  let repoData = null;
  let activePath = '';
  let activeType = 'dir';

  function buildUrl(fullName, path, type) {
    const params = new URLSearchParams();
    params.set('repo', fullName);
    if (path) params.set('path', path);
    if (path && type === 'file') params.set('type', 'file');
    return `/htmls/repo?${params.toString()}`;
  }

  function makeContext() {
    return {
      repoFullName,
      repoData,
      buildUrl,
      navigate: navigateTo,
      isCurrent: (p, t) => activePath === p && activeType === t,
      switchToFile: (p, fileObj) => {
        activeType = 'file';
        window.RepoExplorer.renderFile(makeContext(), p, fileObj);
      },
    };
  }

  function navigateTo(path, type, pushHistory) {
    activePath = path || '';
    activeType = type || 'dir';

    if (pushHistory) {
      try {
        history.pushState({ path: activePath, type: activeType }, '', buildUrl(repoFullName, activePath, activeType));
      } catch (e) {}
    }

    const ctx = makeContext();
    if (activeType === 'file' && activePath) {
      window.RepoExplorer.renderFile(ctx, activePath);
    } else {
      window.RepoExplorer.renderDirectory(ctx, activePath);
    }
  }

  async function init() {
    if (initialized) return;
    const explorer = document.getElementById('repo-explorer');
    if (!explorer) return;
    initialized = true;

    const params = new URLSearchParams(window.location.search);
    repoFullName = window.GHUtils.resolveRepoFromLocation();
    const initialPath = (params.get('path') || '').trim();
    const initialType = params.get('type') === 'file' ? 'file' : 'dir';

    if (!repoFullName) {
      try {
        const { data } = await window.GHUtils.fetchJson('https://api.github.com/users/menzych/repos?per_page=1&sort=updated');
        if (Array.isArray(data) && data[0] && data[0].full_name) {
          repoFullName = data[0].full_name;
        }
      } catch (e) {}
    }

    if (!repoFullName) {
      const titleRootBtn = document.getElementById('repo-title-root');
      const descEl = document.getElementById('repo-sidebar-desc');
      if (titleRootBtn) titleRootBtn.textContent = 'Не выбран';
      if (descEl) descEl.textContent = 'Выберите репозиторий на странице проектов.';
      explorer.innerHTML =
        '<div class="gh-card"><div class="gh-empty-state">Репозиторий не указан. Вернитесь на <a href="/htmls/projects" class="text-violet-300 underline">страницу проектов</a>.</div></div>';
      return;
    }

    try {
      sessionStorage.setItem('selected_repo', repoFullName);
    } catch (e) {}

    const [ownerFallback, nameFallback] = repoFullName.split('/');
    document.title = 'menzych';

    const ownerNameEl = document.getElementById('repo-owner-name');
    const titleRootBtn = document.getElementById('repo-title-root');
    const ghLink = document.getElementById('repo-github-link');
    if (ownerNameEl) {
      ownerNameEl.textContent = ownerFallback;
      if (ownerNameEl.tagName === 'A') ownerNameEl.href = `/htmls/github/${encodeURIComponent(ownerFallback)}`;
    }
    if (titleRootBtn) {
      titleRootBtn.textContent = nameFallback;
      titleRootBtn.addEventListener('click', () => navigateTo('', 'dir', true));
    }
    if (ghLink) {
      const repoParam = `${encodeURIComponent(ownerFallback)}/${encodeURIComponent(nameFallback)}`;
      ghLink.href = `/htmls/releases?repo=${repoParam}#${repoParam}`;
    }

    window.addEventListener('popstate', () => {
      const p = new URLSearchParams(window.location.search);
      navigateTo((p.get('path') || '').trim(), p.get('type') === 'file' ? 'file' : 'dir', false);
    });

    try {
      const [repoRes, contribRes, langsRes, releasesRes] = await Promise.all([
        window.GHUtils.fetchJson(`https://api.github.com/repos/${repoFullName}`),
        window.GHUtils.fetchJson(`https://api.github.com/repos/${repoFullName}/contributors?per_page=30`).catch(() => ({ data: [] })),
        window.GHUtils.fetchJson(`https://api.github.com/repos/${repoFullName}/languages`).catch(() => ({ data: null })),
        window.GHUtils.fetchJson(`https://api.github.com/repos/${repoFullName}/releases?per_page=10`).catch(() => ({ data: [] })),
      ]);

      repoData = repoRes.data;

      const avatarEl = document.getElementById('repo-owner-avatar');
      const starsEl = document.getElementById('repo-stars-count');
      const branchEl = document.getElementById('repo-branch-name');
      const visEl = document.getElementById('repo-visibility');

      if (avatarEl && repoData.owner && repoData.owner.avatar_url) {
        avatarEl.src = repoData.owner.avatar_url;
        avatarEl.alt = repoData.owner.login;
        avatarEl.classList.remove('hidden');
      }
      if (starsEl) starsEl.textContent = String(repoData.stargazers_count || 0);
      if (branchEl) branchEl.textContent = repoData.default_branch || 'main';
      if (visEl) visEl.textContent = repoData.private ? 'Private' : 'Public';

      window.RepoSidebar.render(repoFullName, repoData, contribRes.data, langsRes.data, releasesRes.data);
      navigateTo(initialPath, initialType, false);
    } catch (err) {
      explorer.innerHTML = `<div class="gh-card"><div class="gh-empty-state">${
        err && err.status === 403
          ? 'Превышен лимит запросов GitHub API. Попробуйте обновить страницу чуть позже.'
          : 'Не удалось загрузить репозиторий с GitHub.'
      }</div></div>`;
    }
  }

  return { init };
})();
