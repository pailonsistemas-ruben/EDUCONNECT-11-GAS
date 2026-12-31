// js/carrera-ui.js — Carga data/carrera.json, aplica el tema del Área y helpers compartidos
(function (window) {
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normText(s) {
    return String(s ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function toast(msg, type = 'ok') {
    let wrap = document.querySelector('.toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-container';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 3800);
  }

  function applyTheme(area) {
    if (!area) return;
    const r = document.documentElement.style;
    if (area.color) r.setProperty('--area-color', area.color);
    if (area.dark) r.setProperty('--area-dark', area.dark);
    if (area.glow) r.setProperty('--area-glow', area.glow);
    if (area.soft) r.setProperty('--area-soft', area.soft);
    if (area.border) r.setProperty('--area-border', area.border);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && area.color) meta.setAttribute('content', area.color);
  }

  let cached = null;
  async function loadCarrera(fromSubdir = false) {
    if (cached) return cached;
    const path = fromSubdir ? '../data/carrera.json' : './data/carrera.json';
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error('No se pudo cargar data/carrera.json');
    cached = await res.json();
    applyTheme(cached.carrera?.area);
    // Fill common branded slots
    document.querySelectorAll('[data-carrera-nombre]').forEach(el => el.textContent = cached.carrera.nombre);
    document.querySelectorAll('[data-carrera-codigo]').forEach(el => el.textContent = cached.carrera.codigo);
    document.querySelectorAll('[data-carrera-numero]').forEach(el => el.textContent = cached.carrera.numero);
    document.querySelectorAll('[data-carrera-emoji]').forEach(el => el.textContent = cached.carrera.emoji);
    document.querySelectorAll('[data-area-label]').forEach(el => el.textContent = `${cached.carrera.area.emoji} ${cached.carrera.area.titulo} · ${cached.carrera.area.nombre}`);
    document.querySelectorAll('[data-portal-link]').forEach(el => { el.href = cached.academia.portalUrl; });
    document.querySelectorAll('[data-prompts-link]').forEach(el => { el.href = cached.academia.promptsAppUrl; });
    document.querySelectorAll('[data-drive-link]').forEach(el => { el.href = cached.carrera.driveUrl; });
    document.querySelectorAll('[data-malla-link]').forEach(el => { el.href = cached.carrera.mallaPdf || cached.carrera.driveUrl; });
    return cached;
  }

  function statusBadge(estado) {
    const e = String(estado || '').toUpperCase();
    if (e === 'COMPLETADO') return '<span class="badge badge-ok">✓ Publicado v22</span>';
    if (e.includes('MUESTRA')) return '<span class="badge badge-gold">★ Muestra v22</span>';
    return '<span class="badge">En preparación</span>';
  }

  function fmtDate(val) {
    if (!val) return '—';
    try { return new Date(val).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' }); }
    catch { return String(val).slice(0, 10); }
  }

  function showUpdateBanner(worker, onReload) {
    if (document.getElementById('educonnect-update-banner')) return;
    const bar = document.createElement('div');
    bar.id = 'educonnect-update-banner';
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:10000;width:min(94vw,520px);background:#0f172a;color:#f8fafc;border:1px solid rgba(251,191,36,.65);border-radius:14px;padding:12px 14px;box-shadow:0 16px 36px rgba(0,0,0,.55);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-family:Inter,system-ui,sans-serif;font-size:13px;';
    bar.innerHTML = '<div style="display:flex;align-items:center;gap:8px;flex:1;min-width:190px"><span style="font-size:18px">🔄</span><span><strong>Nueva versión disponible.</strong> Actualiza para que todo funcione correctamente.</span></div><div style="display:flex;gap:6px;flex-shrink:0"><button id="edu-btn-later" type="button" style="background:transparent;color:#cbd5e1;border:1px solid rgba(148,163,184,.4);border-radius:9px;padding:6px 10px;font-size:12px;font-weight:600;cursor:pointer">Luego</button><button id="edu-btn-update" type="button" style="background:#f59e0b;color:#0f172a;border:none;border-radius:9px;padding:6px 12px;font-size:12px;font-weight:800;cursor:pointer">Actualizar ahora</button></div>';
    document.body.appendChild(bar);
    bar.querySelector('#edu-btn-later').addEventListener('click', () => bar.remove());
    bar.querySelector('#edu-btn-update').addEventListener('click', (ev) => {
      ev.currentTarget.disabled = true;
      ev.currentTarget.textContent = 'Actualizando...';
      if (worker) {
        worker.postMessage({ type: 'SKIP_WAITING' });
        setTimeout(onReload, 1800);
      } else {
        onReload();
      }
    });
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    let refreshing = false;
    const doReload = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', doReload);
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdateBanner(reg.waiting, doReload);
      }
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(nw, doReload);
          }
        });
      });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) reg.update().catch(() => {});
      });
    }).catch(() => {});
  }

  window.CarreraUI = { esc, normText, toast, applyTheme, loadCarrera, statusBadge, fmtDate, registerSW };
})(window);
