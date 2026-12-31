window.ProjectsPage = (function () {
  let initialized = false;

  async function runLoad(grid, statusEl, forceRefresh) {
    if (statusEl) statusEl.textContent = 'Загружаю репозитории с GitHub…';
    if (forceRefresh) window.ProjectsRender.renderSkeletons(grid);

    try {
      const projects = await window.ProjectsApi.loadAllRepos(forceRefresh);
      window.ProjectsRender.renderList(grid, statusEl, projects);
    } catch (err) {
      window.ProjectsRender.renderError(grid, statusEl, err);
    }
  }

  function init() {
    if (initialized) return;
    const grid = document.getElementById('projects-grid');
    if (!grid) return;
    initialized = true;

    const statusEl = document.getElementById('projects-status');
    const refreshBtn = document.getElementById('projects-refresh-btn');

    window.ProjectsRender.renderSkeletons(grid);

    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => runLoad(grid, statusEl, true));
    }
    runLoad(grid, statusEl, false);
  }

  return { init };
})();
