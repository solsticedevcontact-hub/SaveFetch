// موصّلات المصادر. كل موصّل يرجع نتائج بنفس الشكل:
// { title, thumb, size, source, url | ia, level, cat }
// المستويات: 4 مضمون · 3 آمن · 2 آمن نسبياً · 1 غير آمن
const UA = { 'User-Agent': 'Raseef/1.0 (open-source downloader)' };
const TRUSTED_HOSTS = ['upload.wikimedia.org', 'archive.org', 'live.staticflickr.com', 'images.unsplash.com', 'cdn.pixabay.com', 'freesound.org', 'cdn.freesound.org'];
const RISKY_EXT = /\.(exe|msi|bat|cmd|scr|vbs|jar|apk|dmg|pkg)$/i;
const BLOCKED_EXT = /\.(scr|vbs|bat|cmd|pif|js)$/i;

async function getJSON(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

// تقييم الأمان: درجة المصدر الأساسية ثم خصم بحسب الامتداد وبروتوكول الاتصال
function rate(base, url, name) {
  let l = base;
  const target = (name || url || '');
  if (url && !url.startsWith('https://')) l = Math.min(l, 1);
  if (BLOCKED_EXT.test(target)) l = 1;
  else if (RISKY_EXT.test(target)) l = Math.min(l, 2);
  return l;
}

async function wikimedia(q, cat) {
  const type = { audio: 'audio', video: 'video', image: 'bitmap' }[cat];
  if (!type) return [];
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=15' +
    '&gsrsearch=' + encodeURIComponent(`filetype:${type} ${q}`) + '&prop=imageinfo&iiprop=url|size&iiurlwidth=240';
  const d = await getJSON(u);
  return Object.values(d.query?.pages || {}).map((p) => {
    const i = p.imageinfo?.[0]; if (!i) return null;
    return { title: p.title.replace(/^File:/, ''), thumb: i.thumburl, size: i.size, source: 'Wikimedia Commons', url: i.url, level: rate(4, i.url, p.title), cat };
  }).filter(Boolean);
}

async function openverse(q, cat) {
  const kind = { image: 'images', audio: 'audio' }[cat];
  if (!kind) return [];
  const d = await getJSON(`https://api.openverse.org/v1/${kind}/?page_size=15&q=${encodeURIComponent(q)}`);
  return (d.results || []).map((r) => {
    let host = ''; try { host = new URL(r.url).hostname; } catch {}
    const base = TRUSTED_HOSTS.includes(host) ? 3 : 2;
    return { title: r.title || 'بدون عنوان', thumb: r.thumbnail, size: r.filesize || null, source: `Openverse · ${r.provider || host}`, url: r.url, level: rate(base, r.url, r.url), cat };
  });
}

async function archive(q, cat) {
  const mt = { audio: 'audio', video: 'movies', game: 'software' }[cat];
  if (!mt) return [];
  const u = 'https://archive.org/advancedsearch.php?output=json&rows=15&fl[]=identifier&fl[]=title&fl[]=item_size&sort[]=downloads+desc&q=' +
    encodeURIComponent(`(${q}) AND mediatype:(${mt})`);
  const d = await getJSON(u);
  // الألعاب أرشيفية ومرفوعة من المستخدمين وقد تتضمن ملفات تنفيذية → "آمن نسبياً" كحد أقصى
  const base = cat === 'game' ? 2 : 3;
  return (d.response?.docs || []).map((r) => ({
    title: r.title, thumb: `https://archive.org/services/img/${r.identifier}`, size: r.item_size || null,
    source: 'Internet Archive', ia: r.identifier, level: base, cat
  }));
}

const CONNECTORS = [wikimedia, openverse, archive];
// لإضافة مصدر جديد (متجر ألعاب مثلاً): أضف دالة بنفس الشكل أعلاه وسجّلها هنا.
// تأكد أن المصدر يوفر API رسمياً أو يسمح شروطه بذلك.

async function search(q, cat) {
  if (!q.trim()) return [];
  const settled = await Promise.allSettled(CONNECTORS.map((c) => c(q, cat)));
  return settled.filter((s) => s.status === 'fulfilled').flatMap((s) => s.value)
    .sort((a, b) => b.level - a.level); // الأكثر أماناً أولاً
}

const PICK = { audio: /\.(mp3|flac|ogg|m4a|wav)$/i, video: /\.(mp4|mkv|webm|ogv)$/i, game: /\.(zip|7z|iso|rar)$/i };
async function resolveUrl(item) {
  if (item.url) return item.url;
  if (!item.ia) return null;
  const m = await getJSON(`https://archive.org/metadata/${encodeURIComponent(item.ia)}`);
  const files = (m.files || []).filter((f) => PICK[item.cat]?.test(f.name));
  const f = files.find((x) => x.source === 'original') || files[0];
  return f ? `https://archive.org/download/${encodeURIComponent(item.ia)}/${encodeURIComponent(f.name)}` : null;
}
module.exports = { search, resolveUrl };
