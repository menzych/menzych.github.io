window.ReleasesPage = (function () {
  const CACHE_TTL_MS = 15 * 60 * 1000;
  let initialized = false;

  async function init() {
    if (initialized) return;
    const listEl = document.getElementById('releases-list');
    if (!listEl) return;
    initialized = true;

    const { resolveRepoFromLocation, readCache, writeCache, fetchJson, pluralize, notifyLayoutUpdate } = window.GHUtils;
    const repoFullName = resolveRepoFromLocation();

    const ownerEl = document.getElementById('releases-owner');
    const nameEl = document.getElementById('releases-repo-name');
    const avatarEl = document.getElementById('releases-owner-avatar');
    const subEl = document.getElementById('releases-subtitle');
    const backRepoLink = document.getElementById('releases-back-repo');
    const ghLink = document.getElementById('releases-github-link');

    if (!repoFullName) {
      if (nameEl) nameEl.textContent = 'Не выбран';
      if (subEl) subEl.textContent = 'Выберите репозиторий на странице проектов';
      listEl.innerHTML =
        '<div class="gh-card"><div class="gh-empty-state">Репозиторий не указан. Вернитесь на <a href="/htmls/projects" class="text-violet-300 underline">страницу проектов</a>.</div></div>';
      return;
    }

    const [ownerPart, repoPart] = repoFullName.split('/');
    const repoParam = `${encodeURIComponent(ownerPart)}/${encodeURIComponent(repoPart)}`;
    document.title = 'menzych';

    if (ownerEl) {
      ownerEl.textContent = ownerPart;
      if (ownerEl.tagName === 'A') ownerEl.href = `/htmls/github/${encodeURIComponent(ownerPart)}`;
    }
    if (nameEl) nameEl.textContent = repoPart;
    if (backRepoLink) backRepoLink.href = `/htmls/repo?repo=${repoParam}#${repoParam}`;
    if (ghLink) ghLink.href = `/htmls/repo?repo=${repoParam}#${repoParam}`;

    try {
      const cacheKey = `gh_releases_${repoFullName}`;
      let payload = readCache(cacheKey, CACHE_TTL_MS);
      if (!payload) {
        const [repoRes, relRes] = await Promise.all([
          fetchJson(`https://api.github.com/repos/${repoFullName}`).catch(() => ({ data: null })),
          fetchJson(`https://api.github.com/repos/${repoFullName}/releases?per_page=30`),
        ]);
        payload = { repo: repoRes.data, releases: Array.isArray(relRes.data) ? relRes.data : [] };
        writeCache(cacheKey, payload);
      }

      if (payload.repo && payload.repo.owner && payload.repo.owner.avatar_url && avatarEl) {
        avatarEl.src = payload.repo.owner.avatar_url;
        avatarEl.alt = payload.repo.owner.login;
        avatarEl.classList.remove('hidden');
      }

      const valid = payload.releases.filter((r) => !r.draft);
      if (subEl) {
        subEl.textContent = valid.length
          ? `${valid.length} ${pluralize(valid.length, 'релиз', 'релиза', 'релизов')}`
          : 'Релизов пока нет';
      }

      listEl.innerHTML = '';
      if (!valid.length) {
        listEl.innerHTML =
          '<div class="gh-card"><div class="gh-empty-state">У этого репозитория пока нет опубликованных релизов.</div></div>';
        notifyLayoutUpdate();
        return;
      }

      let latestMarked = false;
      valid.forEach((release) => {
        const isLatest = !latestMarked && !release.prerelease;
        if (isLatest) latestMarked = true;
        listEl.appendChild(window.ReleasesRender.buildCard(release, isLatest));
      });

      notifyLayoutUpdate();
    } catch (err) {
      if (subEl) subEl.textContent = err && err.status === 403 ? 'Лимит GitHub API' : 'Ошибка загрузки';
      listEl.innerHTML = `<div class="gh-card"><div class="gh-empty-state">${
        err && err.status === 403
          ? 'Превышен лимит запросов GitHub API (60 в час). Попробуйте позже.'
          : 'Не удалось загрузить релизы репозитория.'
      }</div></div>`;
    }
  }

  return { init };
})();
