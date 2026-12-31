window.GitHubProfilePage = (function () {
  let initialized = false;
  let activeOrg = '';
  let activeUser = 'menzych';
  let currentRepos = [];

  function switchTab(tabName) {
    document.querySelectorAll('.ghp-tab').forEach((btn) => {
      const isMatch = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });

    ['overview', 'repos', 'orgs'].forEach((name) => {
      const panel = document.getElementById(`ghp-panel-${name}`);
      if (panel) panel.classList.toggle('hidden', name !== tabName);
    });

    if (tabName === 'overview') {
      requestAnimationFrame(() => window.GitHubContribGraph.draw());
    }
    window.GHUtils.notifyLayoutUpdate();
  }

  function showError(err) {
    const pinnedGrid = document.getElementById('ghp-pinned-grid');
    const msg =
      err && err.status === 403
        ? 'Превышен лимит запросов GitHub API (60 в час). Попробуйте чуть позже.'
        : 'Не удалось загрузить данные профиля с GitHub.';
    if (pinnedGrid) pinnedGrid.innerHTML = `<div class="ghp-empty">${msg}</div>`;
  }

  async function loadUserView(forceRefresh, targetUser) {
    const api = window.GitHubProfileApi;
    const ui = window.GitHubProfileRender;
    const profileUser = targetUser || api.USERNAME;
    activeUser = profileUser;
    activeOrg = '';
    document.title = 'menzych';

    const nameEl = document.getElementById('ghp-name');
    const loginEl = document.getElementById('ghp-login');
    const bioEl = document.getElementById('ghp-bio');
    if (nameEl) nameEl.textContent = 'Загрузка…';
    if (loginEl) loginEl.textContent = `@${profileUser}`;
    if (bioEl) bioEl.textContent = '';

    const backBar = document.getElementById('gh-back-bar');
    const membersWrap = document.getElementById('ghp-side-members-wrap');
    const orgsTabBtn = document.getElementById('ghp-tab-orgs-btn');
    const contribSection = document.getElementById('ghp-contrib-section');
    const activitySection = document.getElementById('ghp-activity-section');

    if (backBar) backBar.classList.toggle('hidden', profileUser.toLowerCase() === api.USERNAME.toLowerCase());
    if (membersWrap) membersWrap.classList.add('hidden');
    if (orgsTabBtn) orgsTabBtn.classList.remove('hidden');
    if (contribSection) contribSection.classList.remove('hidden');
    if (activitySection) activitySection.classList.remove('hidden');

    const payload = await api.loadUserPayload(profileUser, forceRefresh);
    if (payload.isOrgRedirect) {
      return loadOrgView(payload.login, forceRefresh);
    }

    currentRepos = [...payload.repos].sort((a, b) => {
      if ((b.stargazers_count || 0) !== (a.stargazers_count || 0)) {
        return (b.stargazers_count || 0) - (a.stargazers_count || 0);
      }
      return new Date(b.pushed_at || b.updated_at) - new Date(a.pushed_at || a.updated_at);
    });

    const tabReposCount = document.getElementById('ghp-tab-repos-count');
    if (tabReposCount) tabReposCount.textContent = String(currentRepos.length);

    ui.renderProfileHeader(payload.user, false);
    ui.renderOrgs(payload.orgs, (orgLogin) => openOrg(orgLogin, true));
    ui.renderProfileReadme(payload.readme, (u) => openUser(true, u));

    const pinnedTitle = document.getElementById('ghp-pinned-title');
    if (pinnedTitle) {
      pinnedTitle.textContent =
        profileUser.toLowerCase() === api.USERNAME.toLowerCase() ? 'Закреплённые' : `Репозитории ${profileUser}`;
    }

    const pinnedGrid = document.getElementById('ghp-pinned-grid');
    if (pinnedGrid) {
      pinnedGrid.innerHTML = '';
      if (payload.pinned.length) {
        payload.pinned.forEach((r) =>
          pinnedGrid.appendChild(ui.createRepoCard(r, r.owner.login.toLowerCase() !== profileUser.toLowerCase()))
        );
      } else {
        pinnedGrid.innerHTML = '<div class="ghp-empty">Публичных репозиториев пока нет.</div>';
      }
    }

    const contribHeading = document.getElementById('ghp-contrib-heading');
    if (contribHeading) {
      const total = payload.contribData && payload.contribData.total ? payload.contribData.total.lastYear : null;
      contribHeading.textContent =
        typeof total === 'number'
          ? `${total.toLocaleString('ru-RU')} контрибуций за последний год`
          : 'График активности за последний год';
    }
    window.GitHubContribGraph.setData(payload.contribData ? payload.contribData.contributions : null);

    ui.renderActivity(payload.events);
    ui.renderReposGrid(currentRepos, '');
    switchTab('overview');
  }

  async function loadOrgView(orgLogin, forceRefresh) {
    const api = window.GitHubProfileApi;
    const ui = window.GitHubProfileRender;
    activeOrg = orgLogin;
    document.title = 'menzych';

    const backBar = document.getElementById('gh-back-bar');
    const sideOrgsWrap = document.getElementById('ghp-side-orgs-wrap');
    const orgsTabBtn = document.getElementById('ghp-tab-orgs-btn');
    const contribSection = document.getElementById('ghp-contrib-section');
    const activitySection = document.getElementById('ghp-activity-section');
    const membersWrap = document.getElementById('ghp-side-members-wrap');
    const membersList = document.getElementById('ghp-side-members');
    const membersTitle = document.getElementById('ghp-members-title');

    if (backBar) backBar.classList.remove('hidden');
    if (sideOrgsWrap) sideOrgsWrap.classList.add('hidden');
    if (orgsTabBtn) orgsTabBtn.classList.add('hidden');
    if (contribSection) contribSection.classList.add('hidden');
    if (activitySection) activitySection.classList.add('hidden');

    const payload = await api.loadOrgPayload(orgLogin, forceRefresh);

    currentRepos = [...payload.repos].sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0));
    const tabReposCount = document.getElementById('ghp-tab-repos-count');
    if (tabReposCount) tabReposCount.textContent = String(currentRepos.length);

    ui.renderProfileHeader(payload.org, true);
    ui.renderProfileReadme(payload.readme, (u) => openUser(true, u));

    const pinnedTitle = document.getElementById('ghp-pinned-title');
    const pinnedGrid = document.getElementById('ghp-pinned-grid');
    if (pinnedTitle) pinnedTitle.textContent = `Репозитории ${payload.org.login}`;
    if (pinnedGrid) {
      pinnedGrid.innerHTML = '';
      currentRepos.forEach((r) => pinnedGrid.appendChild(ui.createRepoCard(r, false)));
    }

    if (membersWrap && membersList) {
      membersList.innerHTML = '';
      if (payload.members.length) {
        if (membersTitle) membersTitle.textContent = `Участники (${payload.members.length})`;
        payload.members.forEach((m) => {
          const a = document.createElement('a');
          a.href = `/htmls/github/${encodeURIComponent(m.login)}`;
          a.className = 'ghp-org-icon-btn';
          a.title = m.login;
          a.innerHTML = `<img src="${m.avatar_url}" alt="${m.login}" />`;
          a.addEventListener('click', (e) => {
            e.preventDefault();
            openUser(true, m.login);
          });
          membersList.appendChild(a);
        });
        membersWrap.classList.remove('hidden');
      } else {
        membersWrap.classList.add('hidden');
      }
    }

    ui.renderReposGrid(currentRepos, '');
    switchTab('overview');
  }

  function openOrg(orgLogin, pushHistory) {
    if (pushHistory) {
      try {
        history.pushState({ org: orgLogin }, '', `/htmls/github/org/${encodeURIComponent(orgLogin)}`);
      } catch (e) {}
    }
    loadOrgView(orgLogin, false).catch(showError);
  }

  function openUser(pushHistory, targetUser) {
    const u = targetUser || window.GitHubProfileApi.USERNAME;
    if (pushHistory) {
      try {
        const url =
          u.toLowerCase() === window.GitHubProfileApi.USERNAME.toLowerCase()
            ? '/htmls/github'
            : `/htmls/github/${encodeURIComponent(u)}`;
        history.pushState({ user: u }, '', url);
      } catch (e) {}
    }
    loadUserView(false, u).catch(showError);
  }

  function resolveRoute() {
    const orgPath = window.location.pathname.match(/^(?:\/htmls)?\/github\/org\/([\w.-]+)\/?$/i);
    if (orgPath) return { type: 'org', value: decodeURIComponent(orgPath[1]) };

    const userPath = window.location.pathname.match(/^(?:\/htmls)?\/github\/([\w.-]+)\/?$/i);
    if (userPath) {
      const val = decodeURIComponent(userPath[1]);
      if (val.toLowerCase() !== 'index.html' && val.toLowerCase() !== 'github.html') {
        return { type: 'user', value: val };
      }
    }

    const params = new URLSearchParams(window.location.search);
    const qOrg = (params.get('org') || '').trim();
    const qUser = (params.get('user') || '').trim();
    if (qOrg && /^[\w.-]+$/.test(qOrg)) return { type: 'org', value: qOrg };
    if (qUser && /^[\w.-]+$/.test(qUser)) return { type: 'user', value: qUser };

    return { type: 'user', value: window.GitHubProfileApi.USERNAME };
  }

  function applyRoute() {
    const route = resolveRoute();
    if (route.type === 'org') loadOrgView(route.value, false).catch(showError);
    else loadUserView(false, route.value).catch(showError);
  }

  function init() {
    if (initialized) return;
    if (!document.getElementById('ghp-pinned-grid')) return;
    initialized = true;

    const backBtn = document.getElementById('gh-back-to-user');
    const refreshBtn = document.getElementById('ghp-refresh-btn');
    const viewAllBtn = document.getElementById('ghp-view-all-repos');
    const searchInput = document.getElementById('ghp-repo-search');

    document.querySelectorAll('.ghp-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    if (viewAllBtn) viewAllBtn.addEventListener('click', () => switchTab('repos'));
    if (backBtn) backBtn.addEventListener('click', () => openUser(true));

    if (searchInput) {
      searchInput.addEventListener('input', (e) => window.GitHubProfileRender.renderReposGrid(currentRepos, e.target.value));
    }

    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        window.GitHubProfileApi.clearCache();
        if (activeOrg) loadOrgView(activeOrg, true).catch(showError);
        else loadUserView(true, activeUser).catch(showError);
      });
    }

    window.addEventListener('resize', () => window.GitHubContribGraph.draw());
    window.addEventListener('popstate', applyRoute);
    applyRoute();
  }

  return { init };
})();
