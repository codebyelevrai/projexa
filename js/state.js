// ============================================================
// Projexa - State Management (version publique)
// Aucune donnée stockée localement — Export/Import JSON manuel
// ============================================================

const store = {
  pages: {},
  navStack: ['root'],
  selectedIds: [],
  selectedEdgeId: null,
  nextNodeId: 100,
  nextEdgeId: 100,
  view: { x: 0, y: 0, zoom: 1 },
  settings: { ...SETTINGS_DEFAULTS },

  clipboard: null,
  fileStore: {},
  history: [],
  historyIndex: -1,
  historyLock: false,

  get selectedId() {
    return this.selectedIds.length > 0 ? this.selectedIds[this.selectedIds.length - 1] : null;
  },
  set selectedId(id) {
    this.selectedIds = id === null ? [] : [id];
  },

  get currentPageId() { return this.navStack[this.navStack.length - 1]; },
  get currentPage() { return this.pages[this.currentPageId]; },
  get nodes() { const p = this.currentPage; return p ? p.nodes : []; },
  get edges() { const p = this.currentPage; return p ? p.edges : []; },
  get selectedNodes() { return this.nodes.filter(n => this.selectedIds.includes(n.id)); },

  getNode(id) { return this.nodes.find(n => n.id === id); },
  getEdge(id) { return this.edges.find(e => e.id === id); },

  ensurePage(pageId) {
    if (!this.pages[pageId]) this.pages[pageId] = { nodes: [], edges: [] };
  },

  genId() { return 'n' + (this.nextNodeId++); },
  genEdgeId() { return 'e' + (this.nextEdgeId++); },

  // ---- History (Undo / Redo) ----
  pushHistory() {
    if (this.historyLock) return;
    this.history = this.history.slice(0, this.historyIndex + 1);
    const snap = JSON.parse(JSON.stringify({
      pages: this.pages, navStack: this.navStack, selectedIds: this.selectedIds,
      selectedEdgeId: this.selectedEdgeId, nextNodeId: this.nextNodeId, nextEdgeId: this.nextEdgeId,
      view: { x: this.view.x, y: this.view.y, zoom: this.view.zoom },
      settings: { ...this.settings },
    }));
    this.history.push(snap);
    if (this.history.length > 60) this.history.shift();
    this.historyIndex = this.history.length - 1;
  },

  _restore(snap) {
    this.historyLock = true;
    this.pages = snap.pages; this.navStack = snap.navStack;
    this.selectedIds = snap.selectedIds || []; this.selectedEdgeId = snap.selectedEdgeId || null;
    this.nextNodeId = snap.nextNodeId; this.nextEdgeId = snap.nextEdgeId;
    this.view = snap.view; this.settings = snap.settings;
    this.historyLock = false;
  },

  undo() {
    if (this.historyIndex <= 0) return false;
    this.historyIndex--;
    this._restore(this.history[this.historyIndex]);
    R.renderBreadcrumb(); R.render(); U.updateSidebar();
    return true;
  },

  redo() {
    if (this.historyIndex >= this.history.length - 1) return false;
    this.historyIndex++;
    this._restore(this.history[this.historyIndex]);
    R.renderBreadcrumb(); R.render(); U.updateSidebar();
    return true;
  },

  // ---- File store (mémoire uniquement) ----
  saveFileMem(fileId, file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        this.fileStore[fileId] = { dataUrl: reader.result, name: file.name, type: file.type, size: file.size };
        resolve(true);
      };
      reader.onerror = () => resolve(false);
      reader.readAsDataURL(file);
    });
  },

  loadFileMem(fileId) {
    const entry = this.fileStore[fileId];
    if (!entry) return null;
    const byteStr = atob(entry.dataUrl.split(',')[1]);
    const mime = entry.dataUrl.split(',')[0].split(':')[1].split(';')[0];
    const ab = new ArrayBuffer(byteStr.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteStr.length; i++) ia[i] = byteStr.charCodeAt(i);
    return { blob: new Blob([ab], { type: mime }), name: entry.name, type: entry.type, size: entry.size };
  },

  deleteFileMem(fileId) { delete this.fileStore[fileId]; },
  clearFileStore() { this.fileStore = {}; },

  // No-op (plus de persistance automatique)
  save() {},

  // ---- Init ----
  initDefaults() {
    this.pages['root'] = {
      nodes: [
        { id: 'n1', type: 'text', x: 100, y: 120, title: '\u{1F3AF} Objectifs', content: 'D\u00e9finir les buts du projet', color: '#6c63ff', status: 'wip', url: '', path: '', fileId: null, fileName: null },
        { id: 'n2', type: 'text', x: 450, y: 40, title: '\u{1F4CB} T\u00e2ches', content: '\u00c9tapes n\u00e9cessaires', color: '#ff6b9d', status: 'todo', url: '', path: '', fileId: null, fileName: null },
        { id: 'n3', type: 'image', x: 450, y: 240, title: 'Maquette', content: '', color: '#2ed573', status: 'done', url: '', path: '', fileId: null, fileName: null },
        { id: 'n4', type: 'link', x: 450, y: 420, title: 'Documentation', content: '', color: '#45aaf2', status: 'todo', url: 'https://example.com', path: '', fileId: null, fileName: null },
      ],
      edges: [
        { id: 'e1', source: 'n1', target: 'n2' },
        { id: 'e2', source: 'n1', target: 'n3' },
        { id: 'e3', source: 'n1', target: 'n4' },
      ]
    };
  },

  findNodeBySubpageId(subpageId) {
    for (const pid in this.pages) {
      for (const node of this.pages[pid].nodes) {
        if (node.subpageId === subpageId) return node;
      }
    }
    return null;
  },

  // ---- Export / Import JSON (manuel) ----
  exportJSON() {
    return {
      version: 3, pages: this.pages, navStack: this.navStack,
      nextNodeId: this.nextNodeId, nextEdgeId: this.nextEdgeId,
      view: this.view, settings: this.settings,
    };
  },

  importJSON(data) {
    if (data.pages) {
      this.pages = data.pages; this.navStack = data.navStack || ['root'];
      this.nextNodeId = data.nextNodeId || 100; this.nextEdgeId = data.nextEdgeId || 100;
      this.view = data.view || { x: 0, y: 0, zoom: 1 };
      this.settings = data.settings ? { ...SETTINGS_DEFAULTS, ...data.settings } : { ...SETTINGS_DEFAULTS };
      this.selectedIds = []; this.selectedEdgeId = null;
      return true;
    } else if (data.nodes) {
      this.pages = {}; this.pages['root'] = { nodes: data.nodes || [], edges: data.edges || [] };
      this.navStack = ['root']; this.selectedIds = []; this.selectedEdgeId = null;
      this.view = { x: 0, y: 0, zoom: 1 }; this.settings = { ...SETTINGS_DEFAULTS };
      return true;
    }
    return false;
  },

  // ---- Reset ----
  reset() {
    this.pages = {}; this.navStack = ['root'];
    this.selectedIds = []; this.selectedEdgeId = null;
    this.nextNodeId = 100; this.nextEdgeId = 100;
    this.view = { x: 0, y: 0, zoom: 1 }; this.settings = { ...SETTINGS_DEFAULTS };
    this.history = []; this.historyIndex = -1;
    this.clipboard = null; this.clearFileStore();
  },
};
