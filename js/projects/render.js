window.ProjectsRender = (function () {
  const MAX_CARD_TAGS = 4;

  function renderSkeletons(grid) {
    grid.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const sk = document.createElement('div');
      sk.className = 'project-skeleton';
      sk.setAttribute('aria-hidden', 'true');
      grid.appendChild(sk);
    }
  }

  function createCard(project, index) {
    const card = document.createElement('a');
    const [ownerPart, namePart] = project.fullName.split('/');
    const repoParam = `${encodeURIComponent(ownerPart)}/${encodeURIComponent(namePart)}`;
    card.href = `/htmls/repo?repo=${repoParam}#${repoParam}`;
    card.addEventListener('click', () => {
      try {
        sessionStorage.setItem('selected_repo', project.fullName);
      } catch (e) {}
    });
    card.className = 'project-card';
    card.style.animationDelay = `${Math.min(index * 55, 450)}ms`;
    card.setAttribute('data-snow-surface', '');
    card.setAttribute('data-snow-radius', '24');
    card.setAttribute('data-snow-max', '12');
    card.setAttribute('data-snow-inset', '16');

    const top = document.createElement('div');
    const headerRow = document.createElement('div');
    headerRow.className = 'flex items-center justify-between gap-2';

    const ownerWrap = document.createElement('span');
    ownerWrap.className = 'project-owner';
    ownerWrap.title = `Создатель: ${project.owner}`;
    if (project.ownerAvatar) {
      const avatar = document.createElement('img');
      avatar.src = project.ownerAvatar;
      avatar.alt = project.owner;
      avatar.loading = 'lazy';
      avatar.className = 'project-owner-avatar';
      ownerWrap.appendChild(avatar);
    }
    const ownerText = document.createElement('span');
    ownerText.textContent = project.owner;
    ownerWrap.appendChild(ownerText);

    const starsWrap = document.createElement('span');
    starsWrap.className = 'project-stars';
    starsWrap.title = `Звёзды: ${project.stars}`;
    starsWrap.innerHTML =
      '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.75 4.63 1.12 6.53L12 17.46l-5.86 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z"/></svg>';
    const starsNum = document.createElement('span');
    starsNum.textContent = String(project.stars);
    starsWrap.appendChild(starsNum);

    headerRow.appendChild(ownerWrap);
    headerRow.appendChild(starsWrap);
    top.appendChild(headerRow);

    const title = document.createElement('h2');
    title.className = 'project-title';
    title.textContent = project.name;
    top.appendChild(title);

    const desc = document.createElement('p');
    desc.className = project.description ? 'project-desc' : 'project-desc project-desc--empty';
    desc.textContent = project.description || 'Без описания';
    top.appendChild(desc);

    if (project.topics && project.topics.length) {
      const tagsWrap = document.createElement('div');
      tagsWrap.className = 'project-tags';
      const visible = project.topics.slice(0, MAX_CARD_TAGS);
      visible.forEach((topic) => {
        const pill = document.createElement('span');
        pill.className = 'project-tag';
        pill.textContent = `#${topic}`;
        tagsWrap.appendChild(pill);
      });
      const hiddenCount = project.topics.length - visible.length;
      if (hiddenCount > 0) {
        const more = document.createElement('span');
        more.className = 'project-tag project-tag--more';
        more.textContent = `+${hiddenCount}`;
        more.title = project.topics.slice(MAX_CARD_TAGS).map((t) => `#${t}`).join(', ');
        tagsWrap.appendChild(more);
      }
      top.appendChild(tagsWrap);
    }

    card.appendChild(top);

    const meta = document.createElement('div');
    meta.className = 'project-meta';

    const langWrap = document.createElement('span');
    langWrap.className = 'project-meta-item';
    const langSwatch = document.createElement('span');
    langSwatch.className = 'project-lang-swatch';
    langSwatch.style.backgroundColor = (project.language && window.GHUtils.LANG_COLORS[project.language]) || '#a78bfa';
    const langText = document.createElement('span');
    langText.textContent = project.language || 'Не указан';
    langWrap.appendChild(langSwatch);
    langWrap.appendChild(langText);

    const originWrap = document.createElement('span');
    originWrap.className = 'project-meta-item';
    originWrap.title = project.contributorsCount > 1 ? 'Количество контрибьюторов' : 'Автор репозитория';
    originWrap.innerHTML =
      project.contributorsCount > 1
        ? '<svg class="w-3.5 h-3.5 text-violet-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path stroke-linecap="round" stroke-linejoin="round" d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
        : '<svg class="w-3.5 h-3.5 text-violet-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
    const originText = document.createElement('span');
    originText.textContent = project.originLabel;
    originWrap.appendChild(originText);

    meta.appendChild(langWrap);
    meta.appendChild(originWrap);
    card.appendChild(meta);

    return card;
  }

  function renderList(grid, statusEl, projects) {
    grid.innerHTML = '';

    if (!projects.length) {
      const empty = document.createElement('div');
      empty.className = 'project-empty';
      empty.textContent = 'Публичных репозиториев пока не найдено.';
      grid.appendChild(empty);
      if (statusEl) statusEl.textContent = '0 репозиториев';
      return;
    }

    projects.forEach((project, idx) => grid.appendChild(createCard(project, idx)));

    if (statusEl) {
      statusEl.textContent = `Найдено ${projects.length} ${window.GHUtils.pluralize(
        projects.length,
        'репозиторий',
        'репозитория',
        'репозиториев'
      )}`;
    }
    window.GHUtils.notifyLayoutUpdate();
  }

  function renderError(grid, statusEl, err) {
    grid.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'project-empty';
    const isRateLimit = err && err.status === 403;
    box.textContent = isRateLimit
      ? 'GitHub API временно ограничил запросы (лимит 60 запросов в час). Попробуйте обновить чуть позже.'
      : 'Не удалось загрузить проекты с GitHub. Проверьте подключение и попробуйте снова.';
    grid.appendChild(box);
    if (statusEl) {
      statusEl.textContent = isRateLimit ? 'Лимит GitHub API' : 'Ошибка загрузки';
    }
  }

  return { renderSkeletons, renderList, renderError };
})();
