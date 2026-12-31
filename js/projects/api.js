window.ProjectsApi = (function () {
  const USERNAME = 'menzych';
  const CACHE_KEY = `gh_projects_${USERNAME}_v3`;
  const CACHE_TTL_MS = 15 * 60 * 1000;

  function formatContributors(count, creatorName) {
    if (count > 1) {
      return `${count} ${window.GHUtils.pluralize(count, 'контрибьютор', 'контрибьютора', 'контрибьюторов')}`;
    }
    return creatorName;
  }

  async function fetchContributorInfo(repo) {
    try {
      const { data, res } = await window.GHUtils.fetchJson(
        `https://api.github.com/repos/${repo.full_name}/contributors?per_page=100&anon=false`
      );
      if (!Array.isArray(data) || data.length === 0) {
        return { count: 1, soleAuthor: repo.owner.login };
      }

      let count = data.length;
      const link = res.headers.get('Link');
      if (link && count === 100) {
        const lastMatch = link.match(/[?&]page=(\d+)>;\s*rel="last"/);
        if (lastMatch) count = parseInt(lastMatch[1], 10) * 100;
      }

      const soleAuthor = data[0] && data[0].login ? data[0].login : repo.owner.login;
      return { count, soleAuthor };
    } catch (e) {
      return { count: 1, soleAuthor: repo.owner.login };
    }
  }

  async function loadAllRepos(forceRefresh) {
    if (!forceRefresh) {
      const cached = window.GHUtils.readCache(CACHE_KEY, CACHE_TTL_MS);
      if (Array.isArray(cached)) return cached;
    }

    const [userReposResult, orgsResult] = await Promise.all([
      window.GHUtils.fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=updated`),
      window.GHUtils.fetchJson(`https://api.github.com/users/${USERNAME}/orgs`).catch(() => ({ data: [] })),
    ]);

    const allRaw = Array.isArray(userReposResult.data) ? [...userReposResult.data] : [];
    const orgs = Array.isArray(orgsResult.data) ? orgsResult.data : [];

    if (orgs.length) {
      const orgRepoLists = await Promise.all(
        orgs.map((org) =>
          window.GHUtils.fetchJson(`https://api.github.com/orgs/${org.login}/repos?per_page=100&sort=updated`)
            .then((r) => (Array.isArray(r.data) ? r.data : []))
            .catch(() => [])
        )
      );
      for (const list of orgRepoLists) allRaw.push(...list);
    }

    const byName = new Map();
    for (const repo of allRaw) {
      if (repo && repo.full_name && !byName.has(repo.full_name)) {
        byName.set(repo.full_name, repo);
      }
    }

    const uniqueRepos = Array.from(byName.values());
    uniqueRepos.sort((a, b) => {
      if (b.stargazers_count !== a.stargazers_count) return b.stargazers_count - a.stargazers_count;
      return new Date(b.pushed_at || b.updated_at) - new Date(a.pushed_at || a.updated_at);
    });

    const enriched = await Promise.all(
      uniqueRepos.map(async (repo) => {
        const contrib = await fetchContributorInfo(repo);
        return {
          name: repo.name,
          fullName: repo.full_name,
          url: repo.html_url,
          description: repo.description || '',
          stars: repo.stargazers_count || 0,
          language: repo.language || null,
          topics: Array.isArray(repo.topics) ? repo.topics : [],
          owner: repo.owner ? repo.owner.login : USERNAME,
          ownerAvatar: repo.owner ? repo.owner.avatar_url : '',
          contributorsCount: contrib.count,
          originLabel: formatContributors(contrib.count, contrib.soleAuthor || (repo.owner ? repo.owner.login : USERNAME)),
        };
      })
    );

    window.GHUtils.writeCache(CACHE_KEY, enriched);
    return enriched;
  }

  return { loadAllRepos };
})();
