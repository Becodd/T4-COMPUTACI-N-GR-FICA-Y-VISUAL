// Interfaz HTML: contador de cupcakes, barra de precision del monstruo, energia, flecha de olfato, avisos y pantallas
export function createHud() {
  const $ = (id) => document.getElementById(id); let toastId = 0;
  const api = {
    setCupcakes(n, total) { $('cupCount').textContent = `${n} / ${total}`; $('cupIcons').innerHTML = Array.from({ length: total }, (_, i) => `<span class="${i < n ? 'on' : ''}">🧁</span>`).join(''); },
    setAccuracy(a) { const b = $('accFill'); b.style.width = Math.round(a * 100) + '%'; b.style.background = a < 0.4 ? '#7bd36b' : a < 0.7 ? '#f4c542' : '#ff4b4b'; $('accPct').textContent = Math.round(a * 100) + ' %'; },
    setStamina(s) { $('stFill').style.width = s + '%'; },
    // el glifo ➤ apunta a la derecha: se resta 90° para que el angulo 0 signifique «hacia adelante»
    setArrow(angle, dist) { const a = $('arrow'); if (angle === null) { a.classList.remove('on'); return; } a.classList.add('on'); $('arrowIcon').style.transform = `rotate(${angle - Math.PI / 2}rad)`; $('arrowDist').textContent = Math.round(dist) + ' m'; },
    setDanger(v) { $('danger').style.opacity = Math.max(0, Math.min(1, v)); },
    setTime(sec) { const m = Math.floor(sec / 60), s = Math.floor(sec % 60); $('time').textContent = `${m}:${String(s).padStart(2, '0')}`; },
    toast(text) { const t = $('toast'); t.textContent = text; t.className = 'show'; const id = ++toastId; setTimeout(() => { if (id === toastId) t.className = ''; }, 2200); },
    overlay(title, text, hint, cls = '') { const o = $('overlay'); o.className = 'show ' + cls; $('ovTitle').textContent = title; $('ovText').textContent = text; $('ovBtn').textContent = hint; $('ovBtn').style.display = hint ? 'inline-block' : 'none'; },
    cinematic(on) { document.body.classList.toggle('cine', on); if (!on) { api.setBars(0); api.setBlackout(0); api.setFlash(0); } },
    setBars(v) { $('barTop').style.height = (v * 11) + '%'; $('barBot').style.height = (v * 11) + '%'; },
    setBlackout(v) { $('blackout').style.opacity = v; },
    setFlash(v) { $('flash').style.opacity = v; },
    hideOverlay() { $('overlay').className = ''; },
  };
  return api;
}
