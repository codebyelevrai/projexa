// ============================================================
// MindForge - Utilities
// ============================================================

const COLORS = ['#6c63ff', '#ff6b9d', '#ffa502', '#2ed573', '#45aaf2', '#fd9644', '#a55eea', '#20bf6b'];

const NODE_TYPES = {
  text:     { icon: '\u{1F4DD}', label: 'Texte' },
  image:    { icon: '\u{1F5BC}', label: 'Image' },
  video:    { icon: '\u{1F3AC}', label: 'Vid\u00e9o' },
  link:     { icon: '\u{1F517}', label: 'Lien' },
  document: { icon: '\u{1F4C4}', label: 'Document' },
  folder:   { icon: '\u{1F4C1}', label: 'Dossier' },
};

const FILE_ACCEPT = {
  image: 'image/*',
  video: 'video/*',
  document: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip',
};

const SETTINGS_DEFAULTS = {
  bgColor: '#1a1a2e',
  gridColor: '#2a3a5c',
  gridSize: 40,
  showGrid: true,
  defaultNodeColor: '#6c63ff',
  nodeBorderRadius: 12,
};

function escHtml(str) {
  if (!str) return '';
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function statusLabel(status) {
  return status === 'done' ? 'Termin\u00e9' : status === 'wip' ? 'En cours' : '\u00c0 faire';
}

function extractYoutubeId(url) {
  if (!url) return '';
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]+)/);
  return m ? m[1] : '';
}

function randomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' o';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' Ko';
  return (bytes / 1048576).toFixed(1) + ' Mo';
}
