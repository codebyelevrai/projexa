// ============================================================
// Projexa - Navigation & Node Management
// ============================================================

const N = {
  // ---- Subpage navigation ----
  openSubpage(nodeId) {
    const node = store.getNode(nodeId);
    if (!node) return;
    if (!node.subpageId) { node.subpageId = 'sub_' + nodeId; store.ensurePage(node.subpageId); }
    this.navigateTo(node.subpageId);
    U.toast('Sous-page ouverte : ' + (node.title || 'Sans titre'));
  },

  navigateTo(pageId) {
    store.ensurePage(pageId);
    const idx = store.navStack.indexOf(pageId);
    if (idx !== -1) { store.navStack = store.navStack.slice(0, idx + 1); }
    else { store.navStack.push(pageId); }
    store.selectedIds = [];
    store.selectedEdgeId = null;
    store.view = { x: 0, y: 0, zoom: 1 };
    U.closeSidebar();
    R.renderBreadcrumb();
    R.render();
    U.updateSidebar();
    store.save();
  },

  goBack() {
    if (store.navStack.length > 1) {
      store.navStack.pop();
      store.selectedIds = [];
      store.selectedEdgeId = null;
      store.view = { x: 0, y: 0, zoom: 1 };
      U.closeSidebar();
      R.renderBreadcrumb();
      R.render();
      U.updateSidebar();
      store.save();
    }
  },

  // ---- Node CRUD ----
  createNode(x, y, type) {
    type = type || 'text';
    store.pushHistory();
    const id = store.genId();
    const info = NODE_TYPES[type] || NODE_TYPES.text;
    const node = {
      id, type, x: x - 125, y: y - 40,
      title: info.icon + ' Nouveau ' + info.label,
      content: '', color: store.settings.defaultNodeColor,
      status: 'todo', url: '', path: '', fileId: null, fileName: null, subpageId: null,
    };
    store.nodes.push(node);
    R.render();
    store.selectedIds = [id];
    U.updateSidebar();
    store.save();
    U.toast('N\u0153ud ' + info.label + ' cr\u00e9\u00e9');
  },

  createNodeAt(screenX, screenY, type) {
    const r = R.container.getBoundingClientRect();
    const x = (screenX - r.left - store.view.x) / store.view.zoom;
    const y = (screenY - r.top - store.view.y) / store.view.zoom;
    this.createNode(x, y, type);
  },

  createNodeAtCenter(type) {
    const r = R.container.getBoundingClientRect();
    const cx = (r.width / 2 - store.view.x) / store.view.zoom;
    const cy = (r.height / 2 - store.view.y) / store.view.zoom;
    this.createNode(cx, cy, type);
    document.getElementById('newNodeDropdown').classList.remove('show');
  },

  createNodeFromCtx(type) {
    const ctx = document.getElementById('contextMenu');
    const r = ctx.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && ctx.classList.contains('show')) this.createNodeAt(r.left, r.top, type);
    else this.createNodeAtCenter(type);
    ctx.classList.remove('show');
  },

  deleteNode(id) {
    const page = store.currentPage;
    if (!page) return;
    const node = page.nodes.find(n => n.id === id);
    if (node && node.fileId) { store.deleteFileMem(node.fileId); }
    page.nodes = page.nodes.filter(n => n.id !== id);
    page.edges = page.edges.filter(e => e.source !== id && e.target !== id);
    store.selectedIds = store.selectedIds.filter(sid => sid !== id);
    R.render();
    U.updateSidebar();
    store.save();
    U.toast('N\u0153ud supprim\u00e9');
  },

  deleteSelected() {
    const ids = [...store.selectedIds];
    if (ids.length === 0) return;
    if (ids.length === 1) { this.deleteNode(ids[0]); return; }
    store.pushHistory();
    const page = store.currentPage;
    if (!page) return;
    for (const id of ids) {
      const n = page.nodes.find(x => x.id === id);
      if (n && n.fileId) store.deleteFile(n.fileId);
    }
    page.nodes = page.nodes.filter(n => !ids.includes(n.id));
    page.edges = page.edges.filter(e => !ids.includes(e.source) && !ids.includes(e.target));
    store.selectedIds = [];
    R.render();
    U.updateSidebar();
    store.save();
    U.toast(ids.length + ' n\u0153uds supprim\u00e9s');
  },

  duplicateSelected() {
    if (store.selectedIds.length === 0) return;
    store.pushHistory();
    for (const id of [...store.selectedIds]) {
      const src = store.getNode(id);
      if (!src) continue;
      const nid = store.genId();
      const node = { ...src, id: nid, x: src.x + 30, y: src.y + 30, title: src.title + ' (copie)', fileId: null, fileName: null };
      store.nodes.push(node);
    }
    R.render();
    store.save();
    U.toast('N\u0153uds dupliqu\u00e9s');
  },

  editSelected() {
    const el = R.canvas.querySelector('.node.selected .node-title');
    if (el) el.focus();
  },

  cycleStatus(node) {
    const order = ['todo', 'wip', 'done'];
    const idx = order.indexOf(node.status);
    node.status = order[(idx + 1) % 3];
    if (store.selectedIds.includes(node.id)) U.updateSidebar();
    R.render();
    store.save();
    U.toast('Statut : ' + statusLabel(node.status));
  },

  // ---- Edge ----
  deleteSelectedEdge() {
    if (!store.selectedEdgeId) return;
    store.pushHistory();
    const page = store.currentPage;
    if (!page) return;
    page.edges = page.edges.filter(e => e.id !== store.selectedEdgeId);
    store.selectedEdgeId = null;
    R.render();
    store.save();
    U.toast('Connexion supprim\u00e9e');
  },

  // ---- Connections ----
  addEdge(sourceId, targetId) {
    if (sourceId === targetId) return;
    if (store.edges.some(e => e.source === sourceId && e.target === targetId)) { U.toast('Connexion d\u00e9j\u00e0 existante'); return; }
    store.pushHistory();
    store.currentPage.edges.push({ id: store.genEdgeId(), source: sourceId, target: targetId, color: '#8b95a5' });
    R.render();
    store.save();
    U.toast('Connexion cr\u00e9\u00e9e');
  },
};

function deleteSelectedEdge() { N.deleteSelectedEdge(); }
