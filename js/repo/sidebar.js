window.RepoSidebar = (function () {
  function renderReleases(repoFullName, releases) {
    const divider = document.getElementById('repo-releases-divider');
    const section = document.getElementById('repo-releases-section');
    const heading = document.getElementById('repo-releases-heading');
    const listEl = document.getElementById('repo-releases-list');
    if (!divider || !section || !listEl) return;

    const valid = Array.isArray(releases) ? releases.filter((r) => !r.draft) : [];
    if (!valid.length) return;

    const [ownerPart, namePart] = repoFullName.split('/');
    const repoParam = `${encodeURIComponent(ownerPart)}/${encodeURIComponent(namePart)}`;
    const releasesUrl = `/htmls/releases?repo=${repoParam}#${repoParam}`;

    if (heading) heading.textContent = `Релизы (${valid.length})`;

    const latest = valid.find((r) => !r.prerelease) || valid[0];
    const dateStr = latest.published_at ? new Date(latest.published_at).toLocaleDateString('ru-RU') : '';

    listEl.innerHTML = '';
    const summaryCard = document.createElement('a');
    summaryCard.href = releasesUrl;
    summaryCard.className = 'gh-release-card hover:border-violet-400/50 transition-colors';

    const head = document.createElement('div');
    head.className = 'gh-release-head';
    const tag = document.createElement('span');
    tag.className = 'gh-release-tag';
    tag.textContent = latest.name || latest.tag_name;
    head.appendChild(tag);

    const badge = document.createElement('span');
    badge.className = 'gh-release-latest';
    badge.textContent = 'Latest';
    head.appendChild(badge);
    summaryCard.appendChild(head);

    if (dateStr) {
      const dateEl = document.createElement('div');
      dateEl.className = 'gh-release-date';
      dateEl.textContent = `${latest.tag_name} — ${dateStr}`;
      summaryCard.appendChild(dateEl);
    }

    const openHint = document.createElement('div');
    openHint.className = 'mt-1 font-mono text-xs text-violet-300';
    openHint.textContent =
      valid.length > 1 ? `Открыть все релизы (${valid.length}) →` : 'Открыть релиз и скачать →';
    summaryCard.appendChild(openHint);

    listEl.appendChild(summaryCard);
    divider.classList.remove('hidden');
    section.classList.remove('hidden');
  }

  function render(repoFullName, repo, contributors, languages, releases) {
    const { LANG_COLORS, escapeHtml } = window.GHUtils;
    const descEl = document.getElementById('repo-sidebar-desc');
    const tagsEl = document.getElementById('repo-sidebar-tags');
    const contribHeading = document.getElementById('repo-contributors-heading');
    const contribList = document.getElementById('repo-contributors-list');
    const langsDivider = document.getElementById('repo-langs-divider');
    const langsSection = document.getElementById('repo-langs-section');
    const langsBar = document.getElementById('repo-langs-bar');
    const langsList = document.getElementById('repo-langs-list');

    if (descEl) {
      descEl.textContent = repo.description || 'Описание не указано';
      descEl.classList.toggle('gh-side-desc--empty', !repo.description);
    }

    if (tagsEl) {
      tagsEl.innerHTML = '';
      (Array.isArray(repo.topics) ? repo.topics : []).forEach((topic) => {
        const pill = document.createElement('span');
        pill.className = 'gh-tag';
        pill.textContent = `#${topic}`;
        tagsEl.appendChild(pill);
      });
    }

    renderReleases(repoFullName, releases);

    if (contribList) {
      contribList.innerHTML = '';
      const list = Array.isArray(contributors) && contributors.length
        ? contributors
        : repo.owner
          ? [{ login: repo.owner.login, avatar_url: repo.owner.avatar_url }]
          : [];

      if (contribHeading) {
        contribHeading.textContent = list.length > 1 ? `Контрибьюторы (${list.length})` : 'Создатель';
      }

      list.slice(0, 8).forEach((user) => {
        const a = document.createElement('a');
        a.href = `/htmls/github/${encodeURIComponent(user.login)}`;
        a.className = 'gh-contributor-row';

        const left = document.createElement('span');
        left.className = 'gh-contributor-left';
        if (user.avatar_url) {
          const img = document.createElement('img');
          img.src = user.avatar_url;
          img.alt = user.login;
          img.className = 'gh-contributor-avatar';
          left.appendChild(img);
        }
        const name = document.createElement('span');
        name.className = 'truncate font-mono text-xs';
        name.textContent = user.login;
        left.appendChild(name);
        a.appendChild(left);

        if (typeof user.contributions === 'number') {
          const commits = document.createElement('span');
          commits.className = 'font-mono text-[11px] text-zinc-500 shrink-0';
          commits.textContent = `${user.contributions}`;
          a.appendChild(commits);
        }
        contribList.appendChild(a);
      });
    }

    if (languages && langsBar && langsList && langsSection && langsDivider) {
      const entries = Object.entries(languages);
      const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
      if (total > 0) {
        langsBar.innerHTML = '';
        langsList.innerHTML = '';

        entries
          .sort((a, b) => b[1] - a[1])
          .forEach(([lang, bytes]) => {
            const pct = (bytes / total) * 100;
            const color = LANG_COLORS[lang] || '#a78bfa';

            const seg = document.createElement('span');
            seg.style.width = `${pct.toFixed(2)}%`;
            seg.style.backgroundColor = color;
            seg.title = `${lang}: ${pct.toFixed(1)}%`;
            langsBar.appendChild(seg);

            const li = document.createElement('li');
            li.className = 'gh-lang-item';
            li.innerHTML = `<span class="gh-lang-swatch" style="background:${color}"></span><span>${escapeHtml(lang)}</span><span class="text-zinc-500">${pct.toFixed(1)}%</span>`;
            langsList.appendChild(li);
          });

        langsDivider.classList.remove('hidden');
        langsSection.classList.remove('hidden');
      }
    }
  }

  return { render };
})();
