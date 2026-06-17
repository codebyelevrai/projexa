// ============================================================
// Projexa - User Interactions (drag, pan, zoom, connect)
// ============================================================

const I = {
  drag: { active: false, nodeId: null, startX: 0, startY: 0, nodeStartPositions: {} },
  pan: { active: false, startX: 0, startY: 0, viewStartX: 0, viewStartY: 0 },
  connectDrag: null,
  connectMode: { active: false, sourceId: null },
  contextTargetId: null,

  init() {
    this._setupCanvas();
    this._setupGlobalEvents();
  },

  _setupCanvas() {
    const c = R.container;

    c.addEventListener('mousedown', (e) => {
      if (e.button === 1 || (e.button === 0 && (e.target === c || e.target.classList.contains('canvas-grid') || e.target.classList.contains('empty-state')))) {
        if (e.target.closest('.node')) return;
        this.pan.active = true;
        this.pan.startX = e.clientX; this.pan.startY = e.clientY;
        this.pan.viewStartX = store.view.x; this.pan.viewStartY = store.view.y;
        c.classList.add('grabbing');
        e.preventDefault();
      }
    });

    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = c.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const old = store.view.zoom;
      const delta = -e.deltaY * 0.001;
      const nz = Math.max(0.1, Math.min(5, old * (1 + delta)));
      store.view.x = mx - (mx - store.view.x) * (nz / old);
      store.view.y = my - (my - store.view.y) * (nz / old);
      store.view.zoom = nz;
      R.render();
    }, { passive: false });

    c.addEventListener('dblclick', (e) => {
      if (e.target.closest('.node')) return;
      N.createNodeAt(e.clientX, e.clientY, 'text');
    });

    c.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('.node') && !e.target.closest('.connection-line')) {
        e.preventDefault();
        this.contextTargetId = null;
        this.showContextMenu(e.clientX, e.clientY, null);
      }
    });

    c.addEventListener('click', (e) => {
      if (store.selectedEdgeId && !e.target.closest('.connection-line') && !e.target.closest('.node')) {
        store.selectedEdgeId = null; R.render(); U.updateSidebar();
      }
      if (this.connectMode.active && this.connectMode.sourceId && !e.target.closest('.node')) {
        this.connectMode.active = false; this.connectMode.sourceId = null;
        R.canvas.querySelectorAll('.node').forEach(el => el.classList.remove('node-connecting-source'));
        document.body.classList.remove('connecting');
        U.toast('Connexion annul\u00e9e');
      }
      // Deselect all if clicking empty canvas
      if (!e.target.closest('.node') && !e.target.closest('.connection-line')) {
        store.selectedIds = [];
        store.selectedEdgeId = null;
        R.render();
        U.updateSidebar();
      }
    });
  },

  _setupGlobalEvents() {
    document.addEventListener('mousemove', (e) => this._onMouseMove(e));
    document.addEventListener('mouseup', () => this._onMouseUp());
    document.addEventListener('click', () => { document.getElementById('contextMenu').classList.remove('show'); });
    document.addEventListener('keydown', (e) => this._onKeyDown(e));
  },

  _onMouseMove(e) {
    if (this.drag.active && this.drag.nodeId) {
      const dx = (e.clientX - this.drag.startX) / store.view.zoom;
      const dy = (e.clientY - this.drag.startY) / store.view.zoom;
      // Move all dragged nodes
      for (const [id, startPos] of Object.entries(this.drag.nodeStartPositions)) {
        const node = store.getNode(id);
        if (node) { node.x = startPos.x + dx; node.y = startPos.y + dy; }
      }
      R.renderConnections();
      // Quick position update for performance
      for (const [id] of Object.entries(this.drag.nodeStartPositions)) {
        const node = store.getNode(id);
        const el = R.canvas.querySelector(`.node[data-id="${id}"]`);
        if (el && node) { el.style.left = node.x + 'px'; el.style.top = node.y + 'px'; el.classList.add('dragging'); }
      }
      return;
    }
    if (this.pan.active) {
      store.view.x = this.pan.viewStartX + (e.clientX - this.pan.startX);
      store.view.y = this.pan.viewStartY + (e.clientY - this.pan.startY);
      R.canvas.style.transform = `translate(${store.view.x}px, ${store.view.y}px) scale(${store.view.zoom})`;
      R.grid.style.backgroundSize = `${40 * store.view.zoom}px ${40 * store.view.zoom}px`;
    }
  },

  _onMouseUp() {
    if (this.drag.active) {
      // Check if any node actually moved
      let moved = false;
      const node = store.getNode(this.drag.nodeId);
      if (node && (node.x !== this.drag.nodeStartPositions[this.drag.nodeId]?.x || node.y !== this.drag.nodeStartPositions[this.drag.nodeId]?.y)) {
        moved = true;
      }
      for (const id in this.drag.nodeStartPositions) {
        const el = R.canvas.querySelector(`.node[data-id="${id}"]`);
        if (el) el.classList.remove('dragging');
      }
      this.drag.active = false; this.drag.nodeId = null;
      R.container.classList.remove('grabbing');
      if (moved) store.pushHistory();
      store.save();
    }
    if (this.pan.active) { this.pan.active = false; R.container.classList.remove('grabbing'); }
  },

  // ---- Node drag (multi) ----
  startNodeDrag(e, nodeId) {
    // Ensure this node is in the selection
    if (!store.selectedIds.includes(nodeId)) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        store.selectedIds.push(nodeId);
      } else {
        store.selectedIds = [nodeId];
      }
      R.render();
    }
    this.drag.active = true;
    this.drag.nodeId = nodeId;
    this.drag.startX = e.clientX; this.drag.startY = e.clientY;
    this.drag.nodeStartPositions = {};
    for (const id of store.selectedIds) {
      const n = store.getNode(id);
      if (n) this.drag.nodeStartPositions[id] = { x: n.x, y: n.y };
    }
    R.container.classList.add('grabbing');
  },

  // ---- Connection drag ----
  startConnectionDrag(e, nodeId, type) {
    e.preventDefault();
    this.connectDrag = { sourceId: nodeId, tempLine: null };
    document.body.classList.add('connecting');

    const mouseMove = (ev) => {
      const r = R.container.getBoundingClientRect();
      const x = (ev.clientX - r.left - store.view.x) / store.view.zoom;
      const y = (ev.clientY - r.top - store.view.y) / store.view.zoom;
      const src = store.getNode(nodeId);
      if (!src) return;
      const x1 = src.x + 125, y1 = src.y + 50;
      if (this.connectDrag.tempLine) this.connectDrag.tempLine.remove();
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', `M${x1},${y1} L${x},${y}`);
      line.setAttribute('stroke', 'var(--accent)'); line.setAttribute('stroke-width', '2');
      line.setAttribute('stroke-dasharray', '6,4'); line.setAttribute('fill', 'none');
      line.style.pointerEvents = 'none';
      R.svg.appendChild(line);
      this.connectDrag.tempLine = line;
      const els = R.canvas.querySelectorAll('.node');
      let found = null;
      for (const el of els) {
        if (el.dataset.id === nodeId) continue;
        const r2 = el.getBoundingClientRect();
        if (ev.clientX >= r2.left && ev.clientX <= r2.right && ev.clientY >= r2.top && ev.clientY <= r2.bottom) { found = el.dataset.id; break; }
      }
      this.connectDrag.targetId = found;
      els.forEach(el => { el.classList.toggle('node-connecting-target', el.dataset.id === found); el.classList.toggle('node-connecting-source', el.dataset.id === nodeId); });
    };

    const mouseUp = (ev) => {
      document.removeEventListener('mousemove', mouseMove);
      document.removeEventListener('mouseup', mouseUp);
      document.body.classList.remove('connecting');
      if (this.connectDrag.tempLine) this.connectDrag.tempLine.remove();
      R.canvas.querySelectorAll('.node').forEach(el => el.classList.remove('node-connecting-source', 'node-connecting-target'));
      if (this.connectDrag.targetId && this.connectDrag.targetId !== nodeId) N.addEdge(nodeId, this.connectDrag.targetId);
      this.connectDrag = null;
    };
    document.addEventListener('mousemove', mouseMove);
    document.addEventListener('mouseup', mouseUp);
  },

  toggleConnectionMode(nodeId) {
    if (this.connectMode.active && this.connectMode.sourceId === nodeId) {
      this.connectMode.active = false; this.connectMode.sourceId = null;
      R.canvas.querySelectorAll('.node').forEach(el => el.classList.remove('node-connecting-source'));
      document.body.classList.remove('connecting'); return;
    }
    this.connectMode.active = true; this.connectMode.sourceId = nodeId;
    document.body.classList.add('connecting');
    R.canvas.querySelectorAll('.node').forEach(el => el.classList.toggle('node-connecting-source', el.dataset.id === nodeId));
    U.toast('Cliquez sur un n\u0153ud cible pour connecter');
  },

  // ---- Context Menu ----
  showContextMenu(clientX, clientY, nodeId) {
    this.contextTargetId = nodeId;
    const menu = document.getElementById('contextMenu');
    menu.style.left = clientX + 'px';
    menu.style.top = clientY + 'px';
    menu.classList.add('show');
    const hasNode = nodeId !== null;
    const node = hasNode ? store.getNode(nodeId) : null;
    const isFileType = node && (node.type === 'image' || node.type === 'video' || node.type === 'document');
    document.getElementById('ctxSubpage').style.display = hasNode ? 'flex' : 'none';
    document.getElementById('ctxEdit').style.display = hasNode ? 'flex' : 'none';
    document.getElementById('ctxDuplicate').style.display = hasNode ? 'flex' : 'none';
    document.getElementById('ctxConnect').style.display = hasNode ? 'flex' : 'none';
    document.getElementById('ctxUpload').style.display = isFileType ? 'flex' : 'none';
    document.getElementById('ctxDelete').style.display = hasNode ? 'flex' : 'none';
    document.getElementById('ctxDisconnect').style.display = 'none';
  },

  showEdgeContextMenu(clientX, clientY, edgeId) {
    const menu = document.getElementById('contextMenu');
    menu.style.left = clientX + 'px';
    menu.style.top = clientY + 'px';
    menu.classList.add('show');
    ['ctxSubpage','ctxEdit','ctxDuplicate','ctxConnect','ctxUpload','ctxDelete'].forEach(id => document.getElementById(id).style.display = 'none');
    document.getElementById('ctxDisconnect').style.display = 'flex';
  },

  // ---- Zoom ----
  zoomIn() {
    const r = R.container.getBoundingClientRect(); const m = 1.2;
    store.view.x = r.width/2 - (r.width/2 - store.view.x)*m; store.view.y = r.height/2 - (r.height/2 - store.view.y)*m;
    store.view.zoom = Math.min(5, store.view.zoom*m); R.render();
  },
  zoomOut() {
    const r = R.container.getBoundingClientRect(); const m = 1/1.2;
    store.view.x = r.width/2 - (r.width/2 - store.view.x)*m; store.view.y = r.height/2 - (r.height/2 - store.view.y)*m;
    store.view.zoom = Math.max(0.1, store.view.zoom*m); R.render();
  },
  resetView() { store.view = { x: 0, y: 0, zoom: 1 }; R.render(); },

  fitToScreen() {
    const nodes = store.nodes;
    if (nodes.length === 0) return this.resetView();
    const r = R.container.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      if (n.x < minX) minX = n.x; if (n.y < minY) minY = n.y;
      if (n.x + 250 > maxX) maxX = n.x + 250; if (n.y + 100 > maxY) maxY = n.y + 100;
    }
    const margin = 60;
    const z = Math.max(0.1, Math.min(r.width / (maxX - minX + margin*2), r.height / (maxY - minY + margin*2), 2));
    store.view.zoom = z;
    store.view.x = r.width / 2 - (minX + maxX) / 2 * z;
    store.view.y = r.height / 2 - (minY + maxY) / 2 * z;
    R.render();
  },

  // ---- Keyboard ----
  _onKeyDown(e) {
    if (e.target.closest('[contenteditable]') || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    // Undo / Redo
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      if (store.undo()) U.toast('Annul\u00e9');
      else U.toast('Rien \u00e0 annuler');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
      e.preventDefault();
      if (store.redo()) U.toast('R\u00e9tabli');
      else U.toast('Rien \u00e0 r\u00e9tablir');
      return;
    }

    // Ctrl+C / Ctrl+X / Ctrl+V / Ctrl+A
    if (e.ctrlKey || e.metaKey) {
      switch (e.key) {
        case 'c': case 'C':
          e.preventDefault();
          if (store.selectedIds.length > 0) {
            store.clipboard = store.selectedNodes.map(n => ({ ...n }));
            U.toast(store.clipboard.length + ' n\u0153ud' + (store.clipboard.length > 1 ? 's' : '') + ' copi\u00e9' + (store.clipboard.length > 1 ? 's' : ''));
          }
          return;
        case 'x': case 'X':
          e.preventDefault();
          if (store.selectedIds.length > 0) {
            store.clipboard = store.selectedNodes.map(n => ({ ...n }));
            const count = store.selectedIds.length;
            store.pushHistory();
            N.deleteSelected();
            U.toast(count + ' n\u0153ud' + (count > 1 ? 's' : '') + ' coup\u00e9' + (count > 1 ? 's' : ''));
          }
          return;
        case 'v': case 'V':
          e.preventDefault();
          if (store.clipboard && store.clipboard.length > 0) {
            store.pushHistory();
            const newIds = [];
            for (const src of store.clipboard) {
              const id = store.genId();
              const node = { ...src, id, x: src.x + 40, y: src.y + 40, fileId: null, fileName: null, subpageId: null };
              store.nodes.push(node);
              newIds.push(id);
            }
            store.selectedIds = newIds;
            R.render();
            U.updateSidebar();
            store.save();
            U.toast(newIds.length + ' n\u0153ud' + (newIds.length > 1 ? 's' : '') + ' coll\u00e9' + (newIds.length > 1 ? 's' : ''));
          }
          return;
        case 'a': case 'A':
          e.preventDefault();
          store.selectedIds = store.nodes.map(n => n.id);
          store.selectedEdgeId = null;
          R.render();
          U.updateSidebar();
          U.toast(store.selectedIds.length + ' n\u0153ud' + (store.selectedIds.length > 1 ? 's' : '') + ' s\u00e9lectionn\u00e9' + (store.selectedIds.length > 1 ? 's' : ''));
          return;
      }
    }

    switch (e.key) {
      case 'n': case 'N': N.createNodeAtCenter('text'); break;
      case 'Delete': case 'Backspace':
        if (store.selectedEdgeId) N.deleteSelectedEdge();
        else N.deleteSelected();
        break;
      case 'F2': e.preventDefault(); N.editSelected(); break;
      case 'd': case 'D': if (e.ctrlKey || e.metaKey) { e.preventDefault(); N.duplicateSelected(); } break;
      case '+': case '=': this.zoomIn(); break;
      case '-': this.zoomOut(); break;
      case '0': this.resetView(); break;
      case 'Escape':
        U.closeSidebar();
        document.getElementById('contextMenu').classList.remove('show');
        document.getElementById('newNodeDropdown').classList.remove('show');
        if (this.connectMode.active) {
          this.connectMode.active = false; this.connectMode.sourceId = null;
          R.canvas.querySelectorAll('.node').forEach(el => el.classList.remove('node-connecting-source'));
          document.body.classList.remove('connecting');
        }
        store.selectedIds = [];
        store.selectedEdgeId = null;
        R.render();
        U.updateSidebar();
        break;
    }
  },
};
