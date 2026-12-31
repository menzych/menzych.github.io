window.GitHubProfileApi = (function () {
  const USERNAME = 'menzych';
  const PINNED_REPOS = ['4x-team/4xHop', 'menzych/3d-spinner'];
  const CACHE_TTL_MS = 15 * 60 * 1000;

  function clearCache() {
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('gh_profile_'))
        .forEach((k) => sessionStorage.removeItem(k));
    } catch (e) {}
  }

  async function fetchBestUserReadme(username) {
    const candidates =
      username.toLowerCase() === USERNAME.toLowerCase()
        ? [`${username}/${username}`, `${username}/hionixx`]
        : [`${username}/${username}`];

    for (const repoName of candidates) {
      try {
        const { data } = await window.GHUtils.fetchJson(`https://api.github.com/repos/${repoName}/readme`);
        if (data && data.content) {
          return {
            repoFullName: repoName,
            branch: 'main',
            label: `${repoName} / ${data.name || 'README.md'}`,
            text: window.GHUtils.decodeBase64Utf8(data.content),
          };
        }
      } catch (e) {}
    }
    return null;
  }

  async function loadUserPayload(profileUser, forceRefresh) {
    const cacheKey = `gh_profile_v3_user_${profileUser}`;
    if (!forceRefresh) {
      const cached = window.GHUtils.readCache(cacheKey, CACHE_TTL_MS);
      if (cached) return cached;
    }

    const { data: user } = await window.GHUtils.fetchJson(`https://api.github.com/users/${profileUser}`);
    if (user && user.type === 'Organization') {
      return { isOrgRedirect: true, login: user.login || profileUser };
    }

    const [reposRes, orgsRes, eventsRes, readme, contribRes] = await Promise.all([
      window.GHUtils.fetchJson(`https://api.github.com/users/${profileUser}/repos?per_page=100&sort=updated`),
      window.GHUtils.fetchJson(`https://api.github.com/users/${profileUser}/orgs`).catch(() => ({ data: [] })),
      window.GHUtils.fetchJson(`https://api.github.com/users/${profileUser}/events/public?per_page=15`).catch(() => ({ data: [] })),
      fetchBestUserReadme(profileUser),
      window.GHUtils.fetchJson(`https://github-contributions-api.jogruber.de/v4/${profileUser}?y=last`, 4000).catch(() => ({ data: null })),
    ]);

    const orgsRaw = Array.isArray(orgsRes.data) ? orgsRes.data : [];
    const orgsDetailed = await Promise.all(
      orgsRaw.map((o) => window.GHUtils.fetchJson(`https://api.github.com/orgs/${o.login}`).then((r) => r.data).catch(() => o))
    );

    const userRepos = Array.isArray(reposRes.data) ? reposRes.data : [];
    const userRepoMap = new Map(userRepos.map((r) => [r.full_name.toLowerCase(), r]));

    const pinned =
      profileUser.toLowerCase() === USERNAME.toLowerCase()
        ? (
            await Promise.all(
              PINNED_REPOS.map(async (fullName) => {
                const cachedRepo = userRepoMap.get(fullName.toLowerCase());
                if (cachedRepo) return cachedRepo;
                return window.GHUtils.fetchJson(`https://api.github.com/repos/${fullName}`).then((r) => r.data).catch(() => null);
              })
            )
          ).filter(Boolean)
        : userRepos.slice(0, 4);

    const payload = {
      user,
      repos: userRepos,
      pinned,
      orgs: orgsDetailed,
      events: Array.isArray(eventsRes.data) ? eventsRes.data : [],
      readme,
      contribData: contribRes.data,
    };
    window.GHUtils.writeCache(cacheKey, payload);
    return payload;
  }

  async function loadOrgPayload(orgLogin, forceRefresh) {
    const cacheKey = `gh_profile_v2_org_${orgLogin}`;
    if (!forceRefresh) {
      const cached = window.GHUtils.readCache(cacheKey, CACHE_TTL_MS);
      if (cached) return cached;
    }

    const [orgRes, reposRes, membersRes, readmeRes] = await Promise.all([
      window.GHUtils.fetchJson(`https://api.github.com/orgs/${orgLogin}`),
      window.GHUtils.fetchJson(`https://api.github.com/orgs/${orgLogin}/repos?per_page=100&sort=updated`),
      window.GHUtils.fetchJson(`https://api.github.com/orgs/${orgLogin}/public_members?per_page=30`).catch(() => ({ data: [] })),
      window.GHUtils.fetchJson(`https://api.github.com/repos/${orgLogin}/.github/contents/profile/README.md`).catch(() => ({ data: null })),
    ]);

    let readme = null;
    if (readmeRes.data && readmeRes.data.content) {
      try {
        readme = {
          repoFullName: `${orgLogin}/.github`,
          branch: 'main',
          label: `${orgLogin} / .github / profile / README.md`,
          text: window.GHUtils.decodeBase64Utf8(readmeRes.data.content),
        };
      } catch (e) {}
    }

    const payload = {
      org: orgRes.data,
      repos: Array.isArray(reposRes.data) ? reposRes.data : [],
      members: Array.isArray(membersRes.data) ? membersRes.data : [],
      readme,
    };
    window.GHUtils.writeCache(cacheKey, payload);
    return payload;
  }

  return { USERNAME, clearCache, loadUserPayload, loadOrgPayload };
})();
