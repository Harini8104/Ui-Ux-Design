(function () {
  const catalog = Array.isArray(window.DESIGN_CATALOG) ? window.DESIGN_CATALOG : [];
  const app = document.getElementById('app');

  const state = {
    dashboardQuery: '',
    categoryQuery: '',
    activeCategorySlug: null,
    viewport: 'desktop'
  };

  let resizeObserver = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function encodePath(path) {
    return path.split('/').map(encodeURIComponent).join('/');
  }

  function parseRoute() {
    const hash = window.location.hash || '#/';
    const clean = hash.replace(/^#\/?/, '');
    if (!clean) {
      return { view: 'dashboard' };
    }
    const parts = clean.split('/').map(decodeURIComponent);
    if (parts[0] === 'category' && parts[1]) {
      return { view: 'category', slug: parts[1] };
    }
    if (parts[0] === 'preview' && parts[1] && parts[2]) {
      return { view: 'preview', slug: parts[1], filename: parts[2] };
    }
    return { view: 'dashboard' };
  }

  function navigate(hash) {
    if (window.location.hash === hash) {
      render();
    } else {
      window.location.hash = hash;
    }
  }

  function findCategory(slug) {
    return catalog.find((c) => c.slug === slug) || null;
  }

  function disconnectThumbObserver() {
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
  }

  function scaleThumbnails() {
    disconnectThumbObserver();
    const thumbs = document.querySelectorAll('.design-thumb');
    if (!thumbs.length) return;

    const updateScale = (el) => {
      const iframe = el.querySelector('iframe');
      if (!iframe) return;
      const scale = el.clientWidth / 1280;
      iframe.style.transform = `scale(${scale})`;
    };

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          updateScale(entry.target);
        }
      });
      thumbs.forEach((el) => {
        updateScale(el);
        resizeObserver.observe(el);
      });
    } else {
      thumbs.forEach(updateScale);
    }
  }

  function renderTopbar(activeCategory) {
    const totalDesigns = catalog.reduce((sum, c) => sum + c.count, 0);
    return `
      <header class="topbar">
        <div class="topbar-inner">
          <a href="#/" class="brand" aria-label="Go to main dashboard">
            <span class="brand-mark">UI</span>
            <span>UI/UX Design Preview</span>
          </a>
          <div class="topbar-meta">
            ${
              activeCategory
                ? `<a href="#/" class="btn btn-sm">&larr; All Categories</a>`
                : ''
            }
            <span class="stat-pill">${catalog.length} Categories &middot; ${totalDesigns} Designs</span>
          </div>
        </div>
      </header>
    `;
  }

  function renderFooter() {
    const totalDesigns = catalog.reduce((sum, c) => sum + c.count, 0);
    return `
      <footer class="site-footer">
        <div class="site-footer-inner">
          <span>UI/UX Section Design Library &mdash; ${catalog.length} categories, ${totalDesigns} original HTML variations</span>
          <span>Click any design card to inspect live and open the original HTML file.</span>
        </div>
      </footer>
    `;
  }

  function buildDashboardResultsHtml(q) {
    const filteredCategories = catalog.filter((cat) => {
      if (!q) return true;
      if (cat.name.toLowerCase().includes(q) || cat.folder.toLowerCase().includes(q)) {
        return true;
      }
      return cat.designs.some(
        (d) => d.title.toLowerCase().includes(q) || d.filename.toLowerCase().includes(q)
      );
    });

    const matchingDesigns = [];
    if (q) {
      catalog.forEach((cat) => {
        cat.designs.forEach((d) => {
          if (d.title.toLowerCase().includes(q) || d.filename.toLowerCase().includes(q)) {
            matchingDesigns.push({ cat, design: d });
          }
        });
      });
    }

    const cardsHtml = filteredCategories
      .map((cat) => {
        const index = catalog.indexOf(cat) + 1;
        const num = String(index).padStart(2, '0');
        const samples = cat.designs.slice(0, 3).map((d) => {
          return `<li class="sample-tag" title="${escapeHtml(d.title)}">${escapeHtml(d.title)}</li>`;
        });
        if (cat.designs.length > 3) {
          samples.push(`<li class="sample-tag">+${cat.designs.length - 3} more</li>`);
        }

        return `
          <a class="category-card" href="#/category/${encodeURIComponent(cat.slug)}">
            <div class="category-card-top">
              <span class="category-num">${num}</span>
              <span class="count-badge">${cat.count} designs</span>
            </div>
            <h2 class="category-title">${escapeHtml(cat.name)}</h2>
            <p class="category-folder">${escapeHtml(cat.folder)}</p>
            <ul class="category-samples">${samples.join('')}</ul>
            <div class="category-card-footer">
              <span>View designs</span>
              <span aria-hidden="true">&rarr;</span>
            </div>
          </a>
        `;
      })
      .join('');

    const matchesHtml =
      q && matchingDesigns.length
        ? `
        <section class="matches-section">
          <h2 class="section-heading">Matching Designs (${matchingDesigns.length})</h2>
          <div class="matches-list">
            ${matchingDesigns
              .slice(0, 24)
              .map(
                ({ cat, design }) => `
              <a class="match-item" href="#/preview/${encodeURIComponent(cat.slug)}/${encodeURIComponent(design.filename)}">
                <span class="match-cat">${escapeHtml(cat.name)}</span>
                <span class="match-title">${escapeHtml(design.title)}</span>
                <span class="match-file">${escapeHtml(design.filename)}</span>
              </a>
            `
              )
              .join('')}
          </div>
        </section>
      `
        : '';

    return `
      ${
        filteredCategories.length
          ? `<section class="categories-grid" aria-label="Design categories">${cardsHtml}</section>`
          : `<div class="empty-state">
              <h3>No matching categories found</h3>
              <p>No categories or designs matched "${escapeHtml(state.dashboardQuery)}".</p>
              <button type="button" id="reset-dashboard-search" class="btn">Reset search</button>
            </div>`
      }
      ${matchesHtml}
    `;
  }

  function updateDashboardResults() {
    const container = document.getElementById('dashboard-results');
    const clearBtn = document.getElementById('clear-dashboard-search');
    if (clearBtn) {
      clearBtn.hidden = !state.dashboardQuery;
    }
    if (!container) return;

    const q = state.dashboardQuery.trim().toLowerCase();
    container.innerHTML = buildDashboardResultsHtml(q);

    const resetBtn = document.getElementById('reset-dashboard-search');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state.dashboardQuery = '';
        const input = document.getElementById('dashboard-search');
        if (input) {
          input.value = '';
          input.focus();
        }
        updateDashboardResults();
      });
    }
  }

  function renderDashboard() {
    disconnectThumbObserver();
    const totalDesigns = catalog.reduce((sum, c) => sum + c.count, 0);

    app.innerHTML = `
      ${renderTopbar(null)}
      <main class="container">
        <section class="page-header">
          <div>
            <h1 class="page-title">Design Categories</h1>
            <p class="page-subtitle">Select any of the ${catalog.length} website section categories to browse all ${totalDesigns} original HTML variations.</p>
          </div>
          <div class="search-wrap">
            <svg class="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="9" cy="9" r="6"></circle>
              <path d="M13.5 13.5L17 17" stroke-linecap="round"></path>
            </svg>
            <input
              id="dashboard-search"
              class="search-input"
              type="search"
              placeholder="Search categories or designs..."
              value="${escapeHtml(state.dashboardQuery)}"
              aria-label="Search categories or designs"
            >
            <button
              type="button"
              id="clear-dashboard-search"
              class="search-clear"
              aria-label="Clear search"
              ${state.dashboardQuery ? '' : 'hidden'}
            >&times;</button>
          </div>
        </section>

        <div id="dashboard-results"></div>
      </main>
      ${renderFooter()}
    `;

    updateDashboardResults();

    const input = document.getElementById('dashboard-search');
    if (input) {
      input.addEventListener('input', (e) => {
        state.dashboardQuery = e.target.value;
        updateDashboardResults();
      });
    }

    const clearBtn = document.getElementById('clear-dashboard-search');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.dashboardQuery = '';
        if (input) {
          input.value = '';
          input.focus();
        }
        updateDashboardResults();
      });
    }
  }

  function buildCategoryResultsHtml(category, q) {
    const filteredDesigns = category.designs.filter((d) => {
      if (!q) return true;
      return d.title.toLowerCase().includes(q) || d.filename.toLowerCase().includes(q);
    });

    if (!filteredDesigns.length) {
      return `
        <div class="empty-state">
          <h3>No matching designs</h3>
          <p>No files matched "${escapeHtml(state.categoryQuery)}" in ${escapeHtml(category.name)}.</p>
          <button type="button" id="reset-category-search" class="btn">Clear filter</button>
        </div>
      `;
    }

    const designCardsHtml = filteredDesigns
      .map((design) => {
        const idx = category.designs.indexOf(design) + 1;
        const num = String(idx).padStart(2, '0');
        const previewHref = `#/preview/${encodeURIComponent(category.slug)}/${encodeURIComponent(design.filename)}`;
        const rawHref = encodePath(design.path);

        return `
          <article class="design-card">
            <a class="design-thumb" href="${previewHref}" aria-label="Preview ${escapeHtml(design.title)}">
              <iframe
                src="${rawHref}"
                title="${escapeHtml(design.title)} thumbnail"
                loading="lazy"
                tabindex="-1"
              ></iframe>
              <div class="design-thumb-overlay">
                <span class="thumb-badge">Open Preview</span>
              </div>
            </a>
            <div class="design-card-body">
              <div class="design-meta">
                <h2 class="design-title">${num} &middot; ${escapeHtml(design.title)}</h2>
                <div class="design-filename">${escapeHtml(design.filename)}</div>
              </div>
              <div class="design-actions">
                <a class="btn btn-primary btn-sm" href="${previewHref}">Preview Design</a>
                <a class="btn btn-sm" href="${rawHref}" target="_blank" rel="noopener" title="Open standalone HTML file">Open File &nearr;</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    return `<section class="designs-grid" aria-label="${escapeHtml(category.name)}">${designCardsHtml}</section>`;
  }

  function updateCategoryResults(category) {
    const container = document.getElementById('category-results');
    const clearBtn = document.getElementById('clear-category-search');
    if (clearBtn) {
      clearBtn.hidden = !state.categoryQuery;
    }
    if (!container) return;

    const q = state.categoryQuery.trim().toLowerCase();
    container.innerHTML = buildCategoryResultsHtml(category, q);
    scaleThumbnails();

    const resetBtn = document.getElementById('reset-category-search');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state.categoryQuery = '';
        const input = document.getElementById('category-search');
        if (input) {
          input.value = '';
          input.focus();
        }
        updateCategoryResults(category);
      });
    }
  }

  function renderCategory(slug) {
    const category = findCategory(slug);
    if (!category) {
      navigate('#/');
      return;
    }

    if (state.activeCategorySlug !== slug) {
      state.categoryQuery = '';
      state.activeCategorySlug = slug;
    }

    const catIndex = catalog.indexOf(category);
    const prevCat = catIndex > 0 ? catalog[catIndex - 1] : null;
    const nextCat = catIndex < catalog.length - 1 ? catalog[catIndex + 1] : null;

    const categoryOptions = catalog
      .map(
        (c) =>
          `<option value="${escapeHtml(c.slug)}" ${c.slug === category.slug ? 'selected' : ''}>${escapeHtml(c.name)} (${c.count})</option>`
      )
      .join('');

    app.innerHTML = `
      ${renderTopbar(category)}
      <main class="container">
        <div class="breadcrumb-bar">
          <div class="breadcrumb-left">
            <a href="#/" class="btn btn-sm">&larr; Back to Dashboard</a>
            <select id="category-switcher" class="category-select" aria-label="Switch category">
              ${categoryOptions}
            </select>
          </div>
          <div class="breadcrumb-left">
            ${
              prevCat
                ? `<a href="#/category/${encodeURIComponent(prevCat.slug)}" class="btn btn-sm">&lsaquo; ${escapeHtml(prevCat.name)}</a>`
                : ''
            }
            ${
              nextCat
                ? `<a href="#/category/${encodeURIComponent(nextCat.slug)}" class="btn btn-sm">${escapeHtml(nextCat.name)} &rsaquo;</a>`
                : ''
            }
          </div>
        </div>

        <section class="page-header">
          <div>
            <h1 class="page-title">${escapeHtml(category.name)}</h1>
            <p class="page-subtitle">${category.count} HTML variations in <code>${escapeHtml(category.folder)}</code>. Click any design to preview or open the original file.</p>
          </div>
          <div class="search-wrap">
            <svg class="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="9" cy="9" r="6"></circle>
              <path d="M13.5 13.5L17 17" stroke-linecap="round"></path>
            </svg>
            <input
              id="category-search"
              class="search-input"
              type="search"
              placeholder="Filter designs in this category..."
              value="${escapeHtml(state.categoryQuery)}"
              aria-label="Filter designs in this category"
            >
            <button
              type="button"
              id="clear-category-search"
              class="search-clear"
              aria-label="Clear filter"
              ${state.categoryQuery ? '' : 'hidden'}
            >&times;</button>
          </div>
        </section>

        <div id="category-results"></div>
      </main>
      ${renderFooter()}
    `;

    updateCategoryResults(category);

    const switcher = document.getElementById('category-switcher');
    if (switcher) {
      switcher.addEventListener('change', (e) => {
        navigate(`#/category/${encodeURIComponent(e.target.value)}`);
      });
    }

    const input = document.getElementById('category-search');
    if (input) {
      input.addEventListener('input', (e) => {
        state.categoryQuery = e.target.value;
        updateCategoryResults(category);
      });
    }

    const clearBtn = document.getElementById('clear-category-search');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.categoryQuery = '';
        if (input) {
          input.value = '';
          input.focus();
        }
        updateCategoryResults(category);
      });
    }
  }

  function renderPreview(slug, filename) {
    disconnectThumbObserver();
    const category = findCategory(slug);
    if (!category) {
      navigate('#/');
      return;
    }

    const designIndex = category.designs.findIndex((d) => d.filename === filename);
    if (designIndex === -1) {
      navigate(`#/category/${encodeURIComponent(category.slug)}`);
      return;
    }

    const design = category.designs[designIndex];
    const prevDesign = designIndex > 0 ? category.designs[designIndex - 1] : null;
    const nextDesign = designIndex < category.designs.length - 1 ? category.designs[designIndex + 1] : null;
    const rawHref = encodePath(design.path);

    const viewportWidths = {
      desktop: '100%',
      tablet: '768px',
      mobile: '390px'
    };
    const isFramed = state.viewport !== 'desktop';
    const frameWidth = viewportWidths[state.viewport] || '100%';

    app.innerHTML = `
      <div class="preview-shell">
        <header class="preview-bar">
          <div class="preview-group">
            <a class="btn btn-sm" href="#/category/${encodeURIComponent(category.slug)}">&larr; Back to ${escapeHtml(category.name)}</a>
            <a class="btn btn-sm" href="#/">Dashboard</a>
          </div>

          <div class="preview-info">
            <span class="preview-name" title="${escapeHtml(design.title)} (${escapeHtml(design.filename)})">${escapeHtml(design.title)}</span>
            <span class="preview-counter">${designIndex + 1} / ${category.designs.length}</span>
            <div class="preview-group">
              ${
                prevDesign
                  ? `<a class="btn btn-sm" href="#/preview/${encodeURIComponent(category.slug)}/${encodeURIComponent(prevDesign.filename)}" aria-label="Previous design">&lsaquo; Prev</a>`
                  : `<button type="button" class="btn btn-sm" disabled>&lsaquo; Prev</button>`
              }
              ${
                nextDesign
                  ? `<a class="btn btn-sm" href="#/preview/${encodeURIComponent(category.slug)}/${encodeURIComponent(nextDesign.filename)}" aria-label="Next design">Next &rsaquo;</a>`
                  : `<button type="button" class="btn btn-sm" disabled>Next &rsaquo;</button>`
              }
            </div>
          </div>

          <div class="preview-group">
            <div class="viewport-group" role="group" aria-label="Preview viewport width">
              <button type="button" class="viewport-btn ${state.viewport === 'desktop' ? 'active' : ''}" data-vp="desktop">Desktop</button>
              <button type="button" class="viewport-btn ${state.viewport === 'tablet' ? 'active' : ''}" data-vp="tablet">Tablet</button>
              <button type="button" class="viewport-btn ${state.viewport === 'mobile' ? 'active' : ''}" data-vp="mobile">Mobile</button>
            </div>
            <a class="btn btn-primary btn-sm" href="${rawHref}" target="_blank" rel="noopener">Open Original &nearr;</a>
          </div>
        </header>

        <main class="preview-stage ${isFramed ? 'framed' : ''}">
          <iframe
            id="preview-frame"
            class="preview-frame"
            src="${rawHref}"
            title="${escapeHtml(design.title)}"
            style="width: ${frameWidth};"
          ></iframe>
        </main>
      </div>
    `;

    document.querySelectorAll('.viewport-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.viewport = btn.getAttribute('data-vp') || 'desktop';
        const stage = document.querySelector('.preview-stage');
        const frame = document.getElementById('preview-frame');
        document.querySelectorAll('.viewport-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (stage && frame) {
          if (state.viewport === 'desktop') {
            stage.classList.remove('framed');
            frame.style.width = '100%';
          } else {
            stage.classList.add('framed');
            frame.style.width = viewportWidths[state.viewport];
          }
        }
      });
    });
  }

  function render() {
    const route = parseRoute();
    if (route.view === 'category') {
      document.title = `${(findCategory(route.slug) || { name: 'Category' }).name} — UI/UX Design Preview`;
      renderCategory(route.slug);
    } else if (route.view === 'preview') {
      const cat = findCategory(route.slug);
      const d = cat ? cat.designs.find((item) => item.filename === route.filename) : null;
      document.title = d ? `${d.title} — UI/UX Design Preview` : 'Preview — UI/UX Design Preview';
      renderPreview(route.slug, route.filename);
    } else {
      state.activeCategorySlug = null;
      document.title = 'UI/UX Design Preview — 14 Categories & 144 Section Designs';
      renderDashboard();
    }
  }

  window.addEventListener('hashchange', () => {
    render();
    window.scrollTo(0, 0);
  });

  render();
})();
