// ============================================================
// Projexa - Renderer (nodes, connections, breadcrumb)
// ============================================================

const R = {
  container: null,
  canvas: null,
  svg: null,
  grid: null,
  breadcrumb: null,
  objectUrls: {},

  init() {
    this.container = document.getElementById('canvasContainer');
    this.canvas = document.getElementById('canvas');
    this.svg = document.getElementById('connectionsSvg');
    this.grid = document.getElementById('canvasGrid');
    this.breadcrumb = document.getElementById('breadcrumb');
  },

  render() {
    const s = store.settings;
    this.canvas.style.background = s.bgColor;
    this.container.style.background = s.bgColor;
    this.grid.style.backgroundImage = s.showGrid
      ? `radial-gradient(circle, ${s.gridColor} 1px, transparent 1px)`
      : 'none';
    this.grid.style.backgroundSize = `${s.gridSize * Math.max(store.view.zoom, 0.1)}px ${s.gridSize * Math.max(store.view.zoom, 0.1)}px`;
    this.canvas.style.transform = `translate(${store.view.x}px, ${store.view.y}px) scale(${store.view.zoom})`;
    document.getElementById('zoomDisplay').textContent = Math.round(store.view.zoom * 100) + '%';
    this.renderNodes();
    this.renderConnections();
    this.renderEmptyState();
  },

  renderEmptyState() {
    let existing = this.canvas.querySelector('.empty-state');
    if (existing) existing.remove();
    if (store.nodes.length === 0) {
      const el = document.createElement('div');
      el.className = 'empty-state';
      el.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/>
          <line x1="12" y1="7.5" x2="5" y2="16.5"/><line x1="12" y1="7.5" x2="19" y2="16.5"/>
          <line x1="7.5" y1="19" x2="16.5" y2="19"/>
        </svg>
        <h3>Cette page est vide</h3>
        <p>Double-cliquez pour ajouter un n\u0153ud \u00b7 Bouton + \u00b7 Clic droit</p>`;
      this.canvas.appendChild(el);
    }
  },

  // ---- Nodes ----
  renderNodes() {
    this.canvas.querySelectorAll('.node').forEach(el => el.remove());
    for (const node of store.nodes) {
      this._renderNode(node);
    }
  },

  _renderNode(node) {
    const el = document.createElement('div');
    const isSelected = store.selectedIds.includes(node.id);
    el.className = 'node' + (isSelected ? ' selected' : '');
    el.dataset.id = node.id;
    el.style.left = node.x + 'px';
    el.style.top = node.y + 'px';
    el.style.borderRadius = store.settings.nodeBorderRadius + 'px';

    const typeInfo = NODE_TYPES[node.type] || NODE_TYPES.text;
    const hasSubpage = node.subpageId && store.pages[node.subpageId];
    const nodeColor = node.color || store.settings.defaultNodeColor;

    const bodyHtml = this._bodyForType(node);
    const headerActions = this._headerActions(node, hasSubpage);

    el.innerHTML = `
      <div class="node-color-bar" style="background:${nodeColor};border-radius:${store.settings.nodeBorderRadius}px ${store.settings.nodeBorderRadius}px 0 0"></div>
      <div class="node-header">
        <div class="node-title" contenteditable="true" data-placeholder="Titre">${escHtml(node.title || '')}</div>
        <div class="node-actions">${headerActions}</div>
      </div>
      ${bodyHtml}
      <div class="node-footer">
        <div class="node-tags">
          <span class="node-tag ${node.status || 'todo'}">${statusLabel(node.status)}</span>
          <span class="node-type-badge">${typeInfo.icon}</span>
        </div>
        <button class="node-connect-btn" title="Connecter">\u2197</button>
      </div>
      <div class="connection-handle source" data-handle="source"></div>
      <div class="connection-handle target" data-handle="target"></div>
      ${hasSubpage ? `<div class="node-subpage-indicator" title="Contient une sous-page">\u2935</div>` : ''}
    `;

    this._attachNodeEvents(el, node);
    this.canvas.appendChild(el);
  },

  _bodyForType(node) {
    switch (node.type) {
      case 'text':
        return `<div class="node-body text"><div class="node-content" contenteditable="true" data-placeholder="Ajouter une description...">${escHtml(node.content || '')}</div></div>`;
      case 'image':
        if (node.fileId) {
          const url = this.objectUrls[node.fileId] || '';
          if (url) return `<div class="node-body image"><img src="${url}" alt="${escHtml(node.title)}" loading="lazy"></div>`;
          return `<div class="node-body image"><div class="img-placeholder loading">Chargement...</div></div>`;
        }
        if (node.url) {
          return `<div class="node-body image"><img src="${escHtml(node.url)}" alt="${escHtml(node.title)}" loading="lazy" onerror="this.nextElementSibling?this.nextElementSibling.style.display='flex':null;this.style.display='none'"><div class="img-placeholder" style="display:none">Erreur</div></div>`;
        }
        return `<div class="node-body image"><div class="img-placeholder">\u{1F5BC} Cliquez pour importer</div></div>`;
      case 'video':
        if (node.fileId) {
          const url = this.objectUrls[node.fileId] || '';
          if (url) return `<div class="node-body video"><video src="${url}" controls style="width:100%;height:90px;border-radius:6px;background:#000"></video></div>`;
          return `<div class="node-body video"><div class="video-thumb"><span class="play-icon">\u25B6</span><span style="font-size:10px;color:var(--text-secondary);position:absolute;bottom:6px">Chargement...</span></div></div>`;
        }
        if (node.url) {
          return `<div class="node-body video"><div class="video-thumb" onclick="window.open('${escHtml(node.url)}','_blank')"><span class="play-icon">\u25B6</span>${node.url ? `<img src="https://img.youtube.com/vi/${extractYoutubeId(node.url)}/hqdefault.jpg" alt="" onerror="this.style.display='none'">` : ''}</div></div>`;
        }
        return `<div class="node-body video"><div class="video-thumb"><span class="play-icon">\u25B6</span><span style="font-size:10px;color:var(--text-secondary);position:absolute;bottom:6px">Cliquez pour importer</span></div></div>`;
      case 'link':
        return `<div class="node-body link"><div class="link-url">\u{1F517} ${escHtml(node.url || 'Ajouter une URL')}</div></div>`;
      case 'document':
        if (node.fileId && node.fileName) return `<div class="node-body document"><div class="doc-info"><div class="doc-icon">\u{1F4C4}</div><span>${escHtml(node.fileName)}</span></div></div>`;
        return `<div class="node-body document"><div class="doc-info"><div class="doc-icon">\u{1F4C4}</div><span>${escHtml(node.url || 'Aucun document')}</span></div></div>`;
      case 'folder':
        return `<div class="node-body folder"><div class="folder-info"><div class="folder-icon">\u{1F4C1}</div><span>${escHtml(node.path || 'Aucun dossier')}</span></div></div>`;
      default: return '';
    }
  },

  _headerActions(node, hasSubpage) {
    let a = '';
    if (hasSubpage) a += `<button class="node-action-btn subpage">\u2935</button>`;
    if (node.type === 'image' || node.type === 'video' || node.type === 'document') a += `<button class="node-action-btn upload">\u{1F4C2}</button>`;
    a += `<button class="node-action-btn delete">\u2715</button>`;
    return a;
  },

  _attachNodeEvents(el, node) {
    const self = this;

    el.addEventListener('mousedown', (e) => {
      if (e.target.closest('.node-title, .node-content, .node-body')) return;
      if (e.target.closest('.node-action-btn, .node-connect-btn, .connection-handle, .node-tag, .node-subpage-indicator')) return;
      e.stopPropagation();
      I.startNodeDrag(e, node.id);
    });

    el.addEventListener('click', (e) => {
      if (e.target.closest('.node-title, .node-content, .node-body')) return;
      if (e.target.closest('.node-action-btn, .node-connect-btn, .connection-handle, .node-subpage-indicator')) return;
      self._handleNodeClick(e, node);
    });

    el.addEventListener('dblclick', (e) => {
      if (e.target.closest('.node-title, .node-content')) return;
      e.stopPropagation();
      N.openSubpage(node.id);
    });

    // Title
    const titleEl = el.querySelector('.node-title');
    titleEl.addEventListener('focus', () => { store.selectedIds = [node.id]; store.selectedEdgeId = null; self.render(); U.updateSidebar(); });
    titleEl.addEventListener('blur', (e) => {
      const val = e.target.textContent.trim();
      if (val !== node.title) store.pushHistory();
      node.title = val;
      if (store.selectedIds.includes(node.id)) U.updateSidebar();
      store.save();
    });
    titleEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });

    // Content
    const contentEl = el.querySelector('.node-content');
    if (contentEl) {
      contentEl.addEventListener('focus', () => { store.selectedIds = [node.id]; store.selectedEdgeId = null; self.render(); U.updateSidebar(); });
      contentEl.addEventListener('blur', (e) => {
        const val = e.target.textContent.trim();
        if (val !== node.content) store.pushHistory();
        node.content = val;
        if (store.selectedIds.includes(node.id)) U.updateSidebar();
        store.save();
      });
    }

    // Image click full-size
    const img = el.querySelector('.node-body.image img');
    if (img) img.addEventListener('click', (e) => { e.stopPropagation(); self._openFullImage(node); });

    // Video click play
    const vt = el.querySelector('.node-body.video .video-thumb');
    if (vt) vt.addEventListener('click', (e) => { e.stopPropagation(); if (node.url) window.open(node.url, '_blank'); else if (!node.fileId) U.triggerFileUpload(node.id); });

    // Link click
    const lk = el.querySelector('.node-body.link .link-url');
    if (lk) lk.addEventListener('click', (e) => { e.stopPropagation(); if (node.url) window.open(node.url, '_blank'); });

    // Body click → upload
    const body = el.querySelector('.node-body');
    if (body && (node.type === 'image' || node.type === 'video' || node.type === 'document')) {
      body.addEventListener('click', (e) => {
        if (e.target.closest('img, video, .doc-info')) return;
        if (!node.fileId && !node.url) U.triggerFileUpload(node.id);
      });
    }

    // Header buttons
    el.querySelector('.node-action-btn.delete').addEventListener('click', (e) => { e.stopPropagation(); store.pushHistory(); N.deleteNode(node.id); });
    const subBtn = el.querySelector('.node-action-btn.subpage');
    if (subBtn) subBtn.addEventListener('click', (e) => { e.stopPropagation(); N.openSubpage(node.id); });
    const ind = el.querySelector('.node-subpage-indicator');
    if (ind) ind.addEventListener('click', (e) => { e.stopPropagation(); N.openSubpage(node.id); });
    const upBtn = el.querySelector('.node-action-btn.upload');
    if (upBtn) upBtn.addEventListener('click', (e) => { e.stopPropagation(); U.triggerFileUpload(node.id); });

    // Connect
    el.querySelector('.node-connect-btn').addEventListener('click', (e) => { e.stopPropagation(); I.toggleConnectionMode(node.id); });
    el.querySelector('.connection-handle.source').addEventListener('mousedown', (e) => { e.stopPropagation(); I.startConnectionDrag(e, node.id, 'source'); });
    el.querySelector('.connection-handle.target').addEventListener('mousedown', (e) => { e.stopPropagation(); I.startConnectionDrag(e, node.id, 'target'); });

    // Tag cycle
    el.querySelector('.node-tag').addEventListener('click', (e) => { e.stopPropagation(); store.pushHistory(); N.cycleStatus(node); });

    // Context menu
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!store.selectedIds.includes(node.id)) store.selectedIds = [node.id];
      self.render();
      I.showContextMenu(e.clientX, e.clientY, node.id);
    });
  },

  _handleNodeClick(e, node) {
    if (e.ctrlKey || e.metaKey) {
      // Toggle in selection
      const idx = store.selectedIds.indexOf(node.id);
      if (idx !== -1) {
        store.selectedIds.splice(idx, 1);
      } else {
        store.selectedIds.push(node.id);
      }
    } else if (e.shiftKey) {
      // Add to selection
      if (!store.selectedIds.includes(node.id)) store.selectedIds.push(node.id);
    } else {
      // Single select
      store.selectedIds = [node.id];
    }
    store.selectedEdgeId = null;
    self.render();
    U.updateSidebar();
  },

  _openFullImage(node) {
    if (node.fileId) {
      const f = store.loadFileMem(node.fileId);
      if (f) { const u = URL.createObjectURL(f.blob); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); }
    } else if (node.url) window.open(node.url, '_blank');
  },

  _downloadFile(node) {
    if (node.fileId) {
      const f = store.loadFileMem(node.fileId);
      if (f) { const u = URL.createObjectURL(f.blob); const a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
    }
  },

  loadFileObjectUrls() {
    for (const id in this.objectUrls) URL.revokeObjectURL(this.objectUrls[id]);
    this.objectUrls = {};
    for (const node of store.nodes) {
      if (node.fileId) {
        const fd = store.loadFileMem(node.fileId);
        if (fd) this.objectUrls[node.fileId] = URL.createObjectURL(fd.blob);
      }
    }
  },

  // ---- Connections ----
  renderConnections() {
    let paths = '';
    for (const edge of store.edges) {
      const src = store.getNode(edge.source);
      const tgt = store.getNode(edge.target);
      if (!src || !tgt) continue;
      const x1 = src.x + 125, y1 = src.y + 50;
      const x2 = tgt.x + 125, y2 = tgt.y + 50;
      const dx = x2 - x1, dy = y2 - y1;
      const sel = edge.id === store.selectedEdgeId;
      paths += `<path class="connection-line${sel ? ' selected' : ''}" data-edge-id="${edge.id}" d="M${x1},${y1} C${x1+dx*0.4},${y1} ${x2-dx*0.4},${y2} ${x2},${y2}" stroke="${sel ? 'var(--accent)' : (edge.color || '#8b95a5')}" stroke-width="${sel ? 3 : 2}" marker-end="url(#arrowhead)"/>`;
    }
    this.svg.innerHTML = `<defs>
      <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
        <polygon points="0 0, 8 3, 0 6" fill="${store.settings.gridColor}"/>
      </marker>
    </defs>` + paths;

    this.svg.querySelectorAll('.connection-line').forEach(path => {
      path.addEventListener('click', (e) => {
        e.stopPropagation();
        store.selectedEdgeId = path.dataset.edgeId;
        store.selectedIds = [];
        this.render();
        U.updateSidebar();
      });
      path.addEventListener('contextmenu', (e) => {
        e.preventDefault(); e.stopPropagation();
        store.selectedEdgeId = path.dataset.edgeId;
        store.selectedIds = [];
        this.render();
        I.showEdgeContextMenu(e.clientX, e.clientY, path.dataset.edgeId);
      });
    });
  },

  // ---- Breadcrumb ----
  renderBreadcrumb() {
    let html = '';
    if (store.navStack.length > 1) html += `<button class="breadcrumb-back" onclick="N.goBack()">\u2039</button>`;
    for (let i = 0; i < store.navStack.length; i++) {
      const pid = store.navStack[i];
      const cur = i === store.navStack.length - 1;
      let label = 'Projet Principal';
      if (pid !== 'root') { const o = store.findNodeBySubpageId(pid); label = o ? (o.title || 'Sans titre') : pid; }
      if (i > 0) html += `<span class="breadcrumb-sep">\u203A</span>`;
      html += `<button class="breadcrumb-item${cur ? ' current' : ''}" onclick="N.navigateTo('${pid}')" ${cur ? 'disabled' : ''}>${escHtml(label)}</button>`;
    }
    this.breadcrumb.innerHTML = html;
  },
};

function deleteNode(id) { N.deleteNode(id); }
