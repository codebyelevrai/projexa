// ============================================================
// Projexa - UI (sidebar, toolbar, toast, settings, file upload)
// ============================================================

const U = {
  toastTimeout: null,
  fileInput: null,

  toast(msg) {
    const el = document.getElementById('toast');
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    el.textContent = msg;
    el.classList.add('show');
    this.toastTimeout = setTimeout(() => el.classList.remove('show'), 2200);
  },

  // ---- Sidebar ----
  toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
    if (document.getElementById('sidebar').classList.contains('open') && store.selectedIds.length > 0) this.updateSidebar();
  },

  closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
  },

  updateSidebar() {
    const node = store.selectedIds.length === 1 ? store.getNode(store.selectedId) : null;
    const multi = store.selectedIds.length > 1;

    if (!node || multi) {
      // Show multi-selection info
      document.getElementById('propTitle').value = multi ? '(' + store.selectedIds.length + ' s\u00e9lectionn\u00e9s)' : '';
      document.getElementById('propContent').value = '';
      document.getElementById('propUrl').value = '';
      document.getElementById('propPath').value = '';
      document.getElementById('propStatus').value = 'todo';
      document.getElementById('propType').value = 'text';
      document.getElementById('propContentGroup').style.display = multi ? 'none' : 'block';
      document.getElementById('propUrlGroup').style.display = 'none';
      document.getElementById('propPathGroup').style.display = 'none';
      document.getElementById('propFileGroup').style.display = 'none';
      if (multi) {
        const cc = document.getElementById('colorOptions');
        cc.innerHTML = '<div style="font-size:11px;color:var(--text-secondary)">S\u00e9lection multiple</div>';
      }
      return;
    }

    document.getElementById('propType').value = node.type || 'text';
    document.getElementById('propTitle').value = node.title || '';
    document.getElementById('propContent').value = node.content || '';
    document.getElementById('propUrl').value = node.url || '';
    document.getElementById('propPath').value = node.path || '';
    document.getElementById('propStatus').value = node.status || 'todo';

    document.getElementById('propContentGroup').style.display = (!node.type || node.type === 'text') ? 'block' : 'none';
    document.getElementById('propUrlGroup').style.display = (node.type === 'image' || node.type === 'video' || node.type === 'link' || node.type === 'document') ? 'block' : 'none';
    document.getElementById('propPathGroup').style.display = node.type === 'folder' ? 'block' : 'none';

    const isFileType = (node.type === 'image' || node.type === 'video' || node.type === 'document');
    document.getElementById('propFileGroup').style.display = isFileType ? 'block' : 'none';
    if (isFileType) {
      const info = document.getElementById('propFileInfo');
      if (node.fileId && node.fileName) {
        info.innerHTML = `<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-secondary)">
          <span>\u{1F4C1} ${escHtml(node.fileName)}</span>
          <button onclick="U.removeFile('${store.selectedId}')" style="background:none;border:none;color:var(--danger);cursor:pointer;font-size:11px">Supprimer</button>
        </div>`;
      } else {
        info.innerHTML = `<button class="sidebar-file-btn" onclick="U.triggerFileUpload('${store.selectedId}')">\u{1F4C2} Choisir un fichier</button>`;
      }
    }

    const cc = document.getElementById('colorOptions');
    cc.innerHTML = '';
    for (const c of COLORS) {
      const div = document.createElement('div');
      div.className = 'color-option' + (c === node.color ? ' active' : '');
      div.style.background = c;
      div.onclick = () => { store.pushHistory(); node.color = c; this.updateSidebar(); R.render(); store.save(); };
      cc.appendChild(div);
    }
  },

  updateSelectedProp(field, value) {
    const node = store.getNode(store.selectedId);
    if (!node) return;
    if (field === 'title') { store.pushHistory(); node.title = value; }
    else if (field === 'content') { store.pushHistory(); node.content = value; }
    else if (field === 'url') { store.pushHistory(); node.url = value; }
    else if (field === 'path') { store.pushHistory(); node.path = value; }
    else if (field === 'status') { store.pushHistory(); node.status = value; }
    else if (field === 'type') { store.pushHistory(); node.type = value; this.updateSidebar(); }
    R.render();
    store.save();
  },

  // ---- File Upload ----
  triggerFileUpload(nodeId) {
    const node = store.getNode(nodeId);
    if (!node) return;
    const accept = FILE_ACCEPT[node.type] || '*/*';
    if (this.fileInput) this.fileInput.remove();
    const input = document.createElement('input');
    input.type = 'file'; input.accept = accept; input.style.display = 'none';
    input.onchange = (e) => this.handleFileSelect(e, nodeId);
    document.body.appendChild(input);
    this.fileInput = input;
    input.click();
  },

  async handleFileSelect(event, nodeId) {
    const file = event.target.files[0];
    if (!file) return;
    const node = store.getNode(nodeId);
    if (!node) return;
    const maxSize = node.type === 'video' ? 100 * 1048576 : 20 * 1048576;
    if (file.size > maxSize) { this.toast('Fichier trop volumineux (max ' + (maxSize/1048576).toFixed(0) + ' Mo)'); return; }
    this.toast('Importation en cours...');
    store.pushHistory();
    const fileId = 'f_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
    const saved = await store.saveFileMem(fileId, file);
    if (!saved) { this.toast('Erreur lors de l\'importation'); return; }
    node.fileId = fileId; node.fileName = file.name; node.url = '';
    R.loadFileObjectUrls();
    R.render(); this.updateSidebar();
    this.toast('Fichier import\u00e9 : ' + file.name);
  },

  removeFile(nodeId) {
    const node = store.getNode(nodeId);
    if (!node || !node.fileId) return;
    store.pushHistory();
    store.deleteFileMem(node.fileId);
    if (R.objectUrls[node.fileId]) { URL.revokeObjectURL(R.objectUrls[node.fileId]); delete R.objectUrls[node.fileId]; }
    node.fileId = null; node.fileName = null;
    R.render(); this.updateSidebar();
    this.toast('Fichier supprim\u00e9');
  },

  // ---- Export / Import ----
  exportData() {
    const data = store.exportJSON();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'projexa-projet.json'; a.click();
    URL.revokeObjectURL(a.href);
    this.toast('Projet export\u00e9');
  },

  importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (store.importJSON(data)) { R.renderBreadcrumb(); R.render(); this.updateSidebar(); store.save(); this.toast('Projet import\u00e9'); }
        else this.toast('Format invalide');
      } catch (err) { this.toast('Erreur de lecture'); }
    };
    reader.readAsText(file);
    event.target.value = '';
  },

  resetProject() {
    if (confirm('Voulez-vous vraiment cr\u00e9er un nouveau projet ? Les donn\u00e9es actuelles seront perdues.')) {
      store.reset(); store.initDefaults();
      R.renderBreadcrumb(); R.render(); this.updateSidebar(); this.closeSettings();
      this.toast('Nouveau projet cr\u00e9\u00e9');
    }
  },

  toggleNewNodeDropdown() { document.getElementById('newNodeDropdown').classList.toggle('show'); },

  // ---- Settings Panel ----
  toggleSettings() {
    document.getElementById('settingsPanel').classList.toggle('open');
    if (document.getElementById('settingsPanel').classList.contains('open')) this.updateSettingsPanel();
  },

  closeSettings() {
    document.getElementById('settingsPanel').classList.remove('open');
    document.getElementById('sidebar').classList.remove('open');
  },

  updateSettingsPanel() {
    const s = store.settings;
    const g = id => document.getElementById(id);
    if (g('setBgColor')) { g('setBgColor').value = s.bgColor; g('setBgColorText').value = s.bgColor; }
    if (g('setGridColor')) { g('setGridColor').value = s.gridColor; g('setGridColorText').value = s.gridColor; }
    if (g('setGridSize')) { g('setGridSize').value = s.gridSize; g('setGridSizeVal').textContent = s.gridSize + 'px'; }
    if (g('setShowGrid')) g('setShowGrid').checked = s.showGrid;
    if (g('setDefColor')) { g('setDefColor').value = s.defaultNodeColor; g('setDefColorText').value = s.defaultNodeColor; }
    if (g('setBorderRadius')) { g('setBorderRadius').value = s.nodeBorderRadius; g('setBorderRadiusVal').textContent = s.nodeBorderRadius + 'px'; }
  },

  updateSetting(key, value) {
    store.settings[key] = value;
    if (key === 'gridSize') document.getElementById('setGridSizeVal').textContent = value + 'px';
    if (key === 'nodeBorderRadius') document.getElementById('setBorderRadiusVal').textContent = value + 'px';
    R.render(); store.save();
  },
};
