const $ = (s) => document.querySelector(s);
const LV = { 4: ['مضمون', 'ok'], 3: ['آمن', 'safe'], 2: ['آمن نسبياً', 'warn'], 1: ['غير آمن', 'bad'] };
let cat = 'audio', timer, seq = 0;

const fmt = (b) => {
  if (!b) return 'الحجم غير معروف';
  const u = ['بايت', 'ك.ب', 'م.ب', 'ج.ب']; let i = 0;
  while (b >= 1024 && i < 3) { b /= 1024; i++; }
  return b.toFixed(i ? 1 : 0) + ' ' + u[i];
};

async function run() {
  const q = $('#q').value.trim(), id = ++seq, list = $('#list'), st = $('#state');
  list.replaceChildren();
  if (!q) { st.textContent = 'اكتب ما تبحث عنه لتظهر النتائج هنا.'; return; }
  st.textContent = 'جارٍ البحث في المصادر…';
  const res = await window.api.search(q, cat);
  if (id !== seq) return;
  st.textContent = res.length ? '' : 'لا توجد نتائج. جرّب كلمات أبسط أو فئة أخرى.';
  for (const r of res) list.append(row(r));
}

function row(r) {
  const li = document.createElement('li'); li.className = 'row';
  const th = document.createElement('div'); th.className = 'thumb';
  if (r.thumb && r.thumb.startsWith('https://')) th.style.backgroundImage = `url("${encodeURI(r.thumb)}")`;
  const info = document.createElement('div');
  const h = document.createElement('h3'); h.textContent = r.title;
  const m = document.createElement('div'); m.className = 'meta'; m.textContent = `${fmt(r.size)} — ${r.source}`;
  info.append(h, m);
  const [label, cls] = LV[r.level];
  const b = document.createElement('span'); b.className = 'badge ' + cls; b.textContent = label;
  const btn = document.createElement('button'); btn.className = 'get'; btn.textContent = 'تحميل';
  btn.onclick = async () => {
    btn.disabled = true;
    const ok = await window.api.download({ url: r.url, ia: r.ia, cat: r.cat });
    btn.disabled = false;
    if (!ok) toast('تعذّر العثور على رابط تحميل مباشر آمن لهذا الملف.', 'err');
  };
  li.append(th, info, b, btn);
  return li;
}

function toast(text, key) {
  let t = document.getElementById('t-' + key);
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.id = 't-' + key; $('#dl').append(t); }
  return t;
}
const safeId = (n) => 'x' + [...n].map((c) => c.charCodeAt(0)).join('').slice(0, 40);

window.api.onProgress(({ name, received, total }) => {
  const k = safeId(name); let t = document.getElementById('t-' + k);
  if (!t) { t = toast('', k); t.innerHTML = ''; const s = document.createElement('div'); s.textContent = name; const bar = document.createElement('div'); bar.className = 'bar'; bar.append(document.createElement('i')); t.append(s, bar); }
  if (total) t.querySelector('i').style.width = Math.round(received / total * 100) + '%';
});
window.api.onDone(({ name, state, path }) => {
  const k = safeId(name), t = toast('', k); t.replaceChildren();
  const s = document.createElement('div');
  s.textContent = state === 'completed' ? `اكتمل تحميل ${name}` : `فشل تحميل ${name}`;
  t.append(s);
  if (state === 'completed') { const o = document.createElement('button'); o.textContent = 'إظهار في المجلد'; o.onclick = () => window.api.show(path); t.append(o); }
  setTimeout(() => t.remove(), 12000);
});

document.querySelectorAll('.cats button').forEach((b) => b.onclick = () => {
  document.querySelector('.cats .on').classList.remove('on'); b.classList.add('on'); cat = b.dataset.cat; run();
});
$('#q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 450); });
