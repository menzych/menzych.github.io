window.GitHubProfileRender = (function () {
  const MAX_CARD_TAGS = 4;

  function renderProfileReadme(readmeInfo, onOpenUser) {
    const card = document.getElementById('ghp-readme-card');
    const pathEl = document.getElementById('ghp-readme-path');
    const openLink = document.getElementById('ghp-readme-open');
    const bodyEl = document.getElementById('ghp-readme-body');
    if (!card || !bodyEl) return;

    if (!readmeInfo || !readmeInfo.text) {
      card.classList.add('hidden');
      return;
    }

    if (pathEl) pathEl.textContent = readmeInfo.label;
    if (openLink && readmeInfo.repoFullName) {
      const [o, n] = readmeInfo.repoFullName.split('/');
      const param = `${encodeURIComponent(o)}/${encodeURIComponent(n)}`;
      openLink.href = `/htmls/repo?repo=${param}#${param}`;
      openLink.classList.remove('hidden');
    }

    window.GHMarkdown.renderInto(bodyEl, readmeInfo.text, {
      repoFullName: readmeInfo.repoFullName,
      branch: readmeInfo.branch || 'main',
      onLocalLink: (a, localUrl) => {
        const ghLocalUser = localUrl.match(/^(?:\/htmls)?\/github\/([\w.-]+)$/i);
        if (ghLocalUser && typeof onOpenUser === 'function') {
          a.addEventListener('click', (e) => {
            e.preventDefault();
            onOpenUser(decodeURIComponent(ghLocalUser[1]));
          });
        }
      },
    });

    card.classList.remove('hidden');
  }

  function createRepoCard(repo, showOwnerPrefix) {
    const a = document.createElement('a');
    const [ownerPart, namePart] = repo.full_name.split('/');
    const repoParam = `${encodeURIComponent(ownerPart)}/${encodeURIComponent(namePart)}`;
    a.href = `/htmls/repo?repo=${repoParam}#${repoParam}`;
    a.className = 'ghp-repo-card';
    a.setAttribute('data-snow-surface', '');
    a.setAttribute('data-snow-radius', '18');
    a.setAttribute('data-snow-max', '12');
    a.setAttribute('data-snow-inset', '14');
    a.addEventListener('click', () => {
      try {
        sessionStorage.setItem('selected_repo', repo.full_name);
      } catch (e) {}
    });

    const top = document.createElement('div');
    const titleRow = document.createElement('div');
    titleRow.className = 'flex items-center justify-between gap-2';

    const title = document.createElement('h3');
    title.className = 'ghp-repo-title';
    title.textContent = showOwnerPrefix ? repo.full_name : repo.name;

    const vis = document.createElement('span');
    vis.className = 'gh-pill shrink-0';
    vis.textContent = repo.private ? 'Private' : 'Public';

    titleRow.appendChild(title);
    titleRow.appendChild(vis);
    top.appendChild(titleRow);

    const desc = document.createElement('p');
    desc.className = repo.description ? 'ghp-repo-desc' : 'ghp-repo-desc ghp-repo-desc--empty';
    desc.textContent = repo.description || 'Без описания';
    top.appendChild(desc);

    const topics = Array.isArray(repo.topics) ? repo.topics : [];
    if (topics.length) {
      const tags = document.createElement('div');
      tags.className = 'ghp-tags';
      const visible = topics.slice(0, MAX_CARD_TAGS);
      visible.forEach((t) => {
        const pill = document.createElement('span');
        pill.className = 'ghp-tag';
        pill.textContent = `#${t}`;
        tags.appendChild(pill);
      });
      if (topics.length > visible.length) {
        const more = document.createElement('span');
        more.className = 'ghp-tag ghp-tag--more';
        more.textContent = `+${topics.length - visible.length}`;
        tags.appendChild(more);
      }
      top.appendChild(tags);
    }

    a.appendChild(top);

    const meta = document.createElement('div');
    meta.className = 'ghp-repo-meta';

    const langWrap = document.createElement('span');
    langWrap.className = 'inline-flex items-center gap-1.5';
    const swatch = document.createElement('span');
    swatch.className = 'w-2 h-2 rounded-[2px]';
    swatch.style.backgroundColor = (repo.language && window.GHUtils.LANG_COLORS[repo.language]) || '#a78bfa';
    const langText = document.createElement('span');
    langText.textContent = repo.language || 'Не указан';
    langWrap.appendChild(swatch);
    langWrap.appendChild(langText);

    const starsWrap = document.createElement('span');
    starsWrap.className = 'inline-flex items-center gap-1 text-amber-200';
    starsWrap.textContent = `★ ${repo.stargazers_count || 0}`;

    meta.appendChild(langWrap);
    meta.appendChild(starsWrap);
    a.appendChild(meta);

    return a;
  }

  function renderReposGrid(repos, filterText) {
    const grid = document.getElementById('ghp-repos-grid');
    const countEl = document.getElementById('ghp-repos-count');
    if (!grid) return;

    const query = (filterText || '').trim().toLowerCase();
    const filtered = query
      ? repos.filter(
          (r) =>
            r.name.toLowerCase().includes(query) ||
            (r.description && r.description.toLowerCase().includes(query)) ||
            (r.language && r.language.toLowerCase().includes(query))
        )
      : repos;

    grid.innerHTML = '';
    if (countEl) {
      countEl.textContent = `${filtered.length} ${window.GHUtils.pluralize(
        filtered.length,
        'репозиторий',
        'репозитория',
        'репозиториев'
      )}`;
    }

    if (!filtered.length) {
      grid.innerHTML = '<div class="ghp-empty">Ничего не найдено.</div>';
      return;
    }

    filtered.forEach((repo) => grid.appendChild(createRepoCard(repo, false)));
    window.GHUtils.notifyLayoutUpdate();
  }

  function formatEventText(ev) {
    const repoName = ev.repo ? ev.repo.name : '';
    switch (ev.type) {
      case 'PushEvent': {
        const count = ev.payload && Array.isArray(ev.payload.commits) ? ev.payload.commits.length : 1;
        return {
          action: `Сделал ${count} ${window.GHUtils.pluralize(count, 'коммит', 'коммита', 'коммитов')} в`,
          repo: repoName,
        };
      }
      case 'CreateEvent':
        return { action: `Создал ${(ev.payload && ev.payload.ref_type) || 'репозиторий'} в`, repo: repoName };
      case 'WatchEvent':
        return { action: 'Поставил звезду репозиторию', repo: repoName };
      case 'ForkEvent':
        return { action: 'Сделал форк репозитория', repo: repoName };
      case 'IssuesEvent':
        return { action: 'Обновил issue в', repo: repoName };
      case 'PullRequestEvent':
        return { action: 'Обновил Pull Request в', repo: repoName };
      case 'ReleaseEvent':
        return { action: 'Опубликовал релиз в', repo: repoName };
      default:
        return { action: 'Активность в', repo: repoName };
    }
  }

  function renderActivity(events) {
    const listEl = document.getElementById('ghp-activity-list');
    const subEl = document.getElementById('ghp-activity-sub');
    if (!listEl) return;

    listEl.innerHTML = '';
    const items = Array.isArray(events) ? events.slice(0, 8) : [];
    if (subEl) subEl.textContent = items.length ? `Последние ${items.length} событий` : '';

    if (!items.length) {
      listEl.innerHTML = '<div class="ghp-empty">Недавних публичных событий пока нет.</div>';
      return;
    }

    items.forEach((ev) => {
      const info = formatEventText(ev);
      const row = document.createElement('div');
      row.className = 'ghp-timeline-item';

      const top = document.createElement('div');
      top.className = 'flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm';

      const left = document.createElement('span');
      left.className = 'text-zinc-300';
      left.textContent = `${info.action} `;

      if (info.repo && info.repo.includes('/')) {
        const [o, n] = info.repo.split('/');
        const param = `${encodeURIComponent(o)}/${encodeURIComponent(n)}`;
        const link = document.createElement('a');
        link.href = `/htmls/repo?repo=${param}#${param}`;
        link.className = 'font-mono text-violet-300 hover:text-white underline underline-offset-2';
        link.textContent = info.repo;
        left.appendChild(link);
      }

      const date = document.createElement('span');
      date.className = 'font-mono text-[11px] text-zinc-500 shrink-0';
      date.textContent = ev.created_at
        ? new Date(ev.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
        : '';

      top.appendChild(left);
      top.appendChild(date);
      row.appendChild(top);
      listEl.appendChild(row);
    });
  }

  function renderProfileHeader(info, isOrg) {
    const avatarEl = document.getElementById('ghp-avatar');
    const nameEl = document.getElementById('ghp-name');
    const loginEl = document.getElementById('ghp-login');
    const badgeEl = document.getElementById('ghp-kind-badge');
    const bioEl = document.getElementById('ghp-bio');
    const statsEl = document.getElementById('ghp-stats');
    const detailsEl = document.getElementById('ghp-details');
    const extLink = document.getElementById('ghp-external');

    if (avatarEl && info.avatar_url) {
      avatarEl.src = info.avatar_url;
      avatarEl.alt = info.login;
    }
    if (nameEl) nameEl.textContent = info.name || info.login;
    if (loginEl) loginEl.textContent = `@${info.login}`;
    if (badgeEl) badgeEl.classList.toggle('hidden', !isOrg);
    if (bioEl) bioEl.textContent = info.bio || info.description || '';
    if (extLink) extLink.href = '/htmls/projects';

    if (statsEl) {
      statsEl.innerHTML = !isOrg
        ? `<span><strong>${info.followers ?? 0}</strong> followers</span><span><strong>${info.following ?? 0}</strong> following</span>`
        : `<span><strong>${info.public_repos ?? 0}</strong> публичных репо</span>`;
    }

    if (detailsEl) {
      detailsEl.innerHTML = '';
      if (info.blog) {
        const href = /^https?:\/\//i.test(info.blog) ? info.blog : `https://${info.blog}`;
        const row = document.createElement('div');
        row.className = 'ghp-detail-row font-mono text-xs';
        row.innerHTML = `<a href="${href}" target="_blank" rel="noopener noreferrer">${info.blog}</a>`;
        detailsEl.appendChild(row);
      }
      if (info.location) {
        const row = document.createElement('div');
        row.className = 'ghp-detail-row font-mono text-xs';
        row.textContent = info.location;
        detailsEl.appendChild(row);
      }
      if (info.created_at) {
        const row = document.createElement('div');
        row.className = 'ghp-detail-row font-mono text-xs';
        row.textContent = `На GitHub с ${new Date(info.created_at).getFullYear()}`;
        detailsEl.appendChild(row);
      }
    }
  }

  function renderOrgs(orgs, onOpenOrg) {
    const sideWrap = document.getElementById('ghp-side-orgs-wrap');
    const sideList = document.getElementById('ghp-side-orgs');
    const tabCount = document.getElementById('ghp-tab-orgs-count');
    const grid = document.getElementById('ghp-orgs-grid');

    if (tabCount) tabCount.textContent = String(orgs.length);

    if (sideWrap && sideList) {
      sideList.innerHTML = '';
      if (orgs.length) {
        orgs.forEach((org) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ghp-org-icon-btn';
          btn.title = org.name || org.login;
          btn.innerHTML = `<img src="${org.avatar_url}" alt="${org.login}" />`;
          btn.addEventListener('click', () => onOpenOrg(org.login));
          sideList.appendChild(btn);
        });
        sideWrap.classList.remove('hidden');
      } else {
        sideWrap.classList.add('hidden');
      }
    }

    if (grid) {
      grid.innerHTML = '';
      if (!orgs.length) {
        grid.innerHTML = '<div class="ghp-empty">Публичных организаций не найдено.</div>';
        return;
      }
      orgs.forEach((org) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'ghp-org-card';
        card.setAttribute('data-snow-surface', '');
        card.setAttribute('data-snow-radius', '18');
        card.setAttribute('data-snow-max', '12');
        card.setAttribute('data-snow-inset', '14');

        const left = document.createElement('div');
        left.className = 'flex items-center gap-3.5 min-w-0';
        left.innerHTML = `<img src="${org.avatar_url}" alt="${org.login}" class="ghp-org-card-avatar" />`;

        const info = document.createElement('div');
        info.className = 'min-w-0';
        const title = document.createElement('div');
        title.className = 'font-display font-extrabold text-white text-base truncate';
        title.textContent = org.name || org.login;
        const sub = document.createElement('div');
        sub.className = 'font-mono text-xs text-violet-300 truncate';
        sub.textContent = `@${org.login}`;
        info.appendChild(title);
        info.appendChild(sub);

        if (org.description) {
          const d = document.createElement('div');
          d.className = 'text-xs text-zinc-400 mt-1';
          d.textContent = org.description;
          info.appendChild(d);
        }

        left.appendChild(info);
        const arrow = document.createElement('span');
        arrow.className = 'font-mono text-sm text-violet-300 shrink-0';
        arrow.textContent = '→';

        card.appendChild(left);
        card.appendChild(arrow);
        card.addEventListener('click', () => onOpenOrg(org.login));
        grid.appendChild(card);
      });
    }
  }

  return {
    renderProfileReadme,
    createRepoCard,
    renderReposGrid,
    renderActivity,
    renderProfileHeader,
    renderOrgs,
  };
})();
