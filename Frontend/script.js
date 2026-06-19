const API = 'http://localhost:5000';

let allUrls      = [];
let deleteTarget = null;

// ── Shorten ───────────────────────────────────────────────────
document.getElementById('shorten-btn').addEventListener('click', shortenURL);
document.getElementById('url-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') shortenURL();
});

async function shortenURL() {
  const url    = document.getElementById('url-input').value.trim();
  const custom = document.getElementById('custom-input').value.trim();

  if (!url) { showAlert('Please enter a URL', 'error'); return; }

  try {
    const res  = await fetch(`${API}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, custom })
    });
    const data = await res.json();
    if (!res.ok) { showAlert(data.error, 'error'); return; }

    showAlert('', '');
    showResult(data);
    document.getElementById('url-input').value    = '';
    document.getElementById('custom-input').value = '';
    loadURLs();
  } catch {
    showAlert('Cannot connect to server. Is it running?', 'error');
  }
}

// ── Result ────────────────────────────────────────────────────
function showResult(data) {
  const card = document.getElementById('result-card');
  const link = document.getElementById('result-url');
  const orig = document.getElementById('result-original');
  link.textContent = data.short_url;
  link.href        = data.short_url;
  orig.textContent = data.original;
  card.classList.remove('hidden');
}

// ── Copy ──────────────────────────────────────────────────────
document.getElementById('copy-btn').addEventListener('click', () => {
  const url = document.getElementById('result-url').textContent;
  copyToClipboard(url, document.getElementById('copy-btn'));
});

function copyToClipboard(text, btn = null) {
  navigator.clipboard.writeText(text).then(() => {
    if (btn) {
      const orig = btn.innerHTML;
      btn.innerHTML = '<i class="fas fa-check"></i> Copied!';
      btn.classList.add('copied');
      setTimeout(() => { btn.innerHTML = orig; btn.classList.remove('copied'); }, 2000);
    }
    showToast('Copied to clipboard');
  });
}

// ── Load URLs ─────────────────────────────────────────────────
async function loadURLs() {
  try {
    const res = await fetch(`${API}/urls`);
    allUrls   = await res.json();
    updateStats(allUrls);
    renderTable(allUrls);
  } catch {
    document.getElementById('urls-container').innerHTML =
      '<p style="color:var(--dim);padding:20px;text-align:center">Could not load URLs.</p>';
  }
}

function updateStats(urls) {
  const today = new Date().toDateString();
  document.getElementById('stat-total').textContent  = urls.length;
  document.getElementById('stat-clicks').textContent = urls.reduce((s, u) => s + u.clicks, 0);
  document.getElementById('stat-today').textContent  =
    urls.filter(u => new Date(u.created_at).toDateString() === today).length;
}

function renderTable(urls) {
  const container = document.getElementById('urls-container');
  if (!urls.length) {
    container.innerHTML = `<table><thead><tr>
      <th>Short URL</th><th>Original</th><th>Clicks</th><th>Created</th><th></th>
    </tr></thead><tbody>
      <tr class="empty-row"><td colspan="5">No URLs yet. Shorten one above.</td></tr>
    </tbody></table>`;
    return;
  }

  const rows = urls.map(u => {
    const short = `${API}/r/${u.code}`;
    return `<tr>
      <td class="td-short">
        <a href="${short}" target="_blank">/r/${u.code}</a>
      </td>
      <td class="td-original" title="${u.original}">${u.original}</td>
      <td><span class="clicks-badge">🖱 ${u.clicks}</span></td>
      <td style="color:var(--dim);font-size:0.82rem">${formatDate(u.created_at)}</td>
      <td>
        <div class="td-actions">
          <button class="action-btn copy" title="Copy"
            onclick="copyToClipboard('${short}')">
            <i class="fas fa-copy"></i>
          </button>
          <button class="action-btn delete" title="Delete"
            onclick="confirmDelete('${u.code}')">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>`;
  }).join('');

  container.innerHTML = `<table>
    <thead><tr>
      <th>Short URL</th><th>Original</th><th>Clicks</th><th>Created</th><th></th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

// ── Search ────────────────────────────────────────────────────
document.getElementById('search-input').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase();
  renderTable(allUrls.filter(u =>
    u.code.toLowerCase().includes(q) || u.original.toLowerCase().includes(q)
  ));
});

// ── Delete ────────────────────────────────────────────────────
function confirmDelete(code) {
  deleteTarget = code;
  document.getElementById('modal-code').textContent = `/r/${code}`;
  document.getElementById('delete-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('delete-modal').classList.add('hidden');
  deleteTarget = null;
}

document.getElementById('confirm-delete').addEventListener('click', async () => {
  if (!deleteTarget) return;
  await fetch(`${API}/urls/${deleteTarget}`, { method: 'DELETE' });
  closeModal();
  loadURLs();
  showToast('Link deleted');
});

// ── Alert ─────────────────────────────────────────────────────
function showAlert(msg, type) {
  const el = document.getElementById('alert');
  if (!msg) { el.className = 'alert hidden'; return; }
  el.textContent = msg;
  el.className   = `alert ${type}`;
}

// ── Toast ─────────────────────────────────────────────────────
function showToast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const t = document.createElement('div');
  t.className   = 'toast';
  t.innerHTML   = `<i class="fas fa-check-circle" style="color:var(--success)"></i> ${msg}`;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

// ── Helpers ───────────────────────────────────────────────────
function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

// ── Init ──────────────────────────────────────────────────────
loadURLs();
