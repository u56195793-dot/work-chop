const KEY = 'shop-profit';
const $ = id => document.getElementById(id);
let data = {};
try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}

// يقبل الأرقام العربية والفاصلة
function num(text) {
  const t = String(text).trim()
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[,٫]/g, '.');
  if (t === '') return 0;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
const profit = r => r.sales - r.cost - r.exp;
const fmt = n => (Math.round(n * 100) / 100).toLocaleString('en-US') + ' درهم';
const today = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch (e) { return false; }
}
function show(el, n) { el.textContent = fmt(n); el.classList.toggle('neg', n < 0); }

function render() {
  const date = $('date').value;
  const days = Object.keys(data).filter(d => d.startsWith(date.slice(0, 7))).sort().reverse();
  show($('day'), data[date] ? profit(data[date]) : 0);
  show($('month'), days.reduce((s, d) => s + profit(data[d]), 0));
  $('list').textContent = '';
  for (const d of days) {
    const row = document.createElement('div');
    row.className = 'row';
    const text = document.createElement('span');
    text.textContent = d.slice(8) + '/' + d.slice(5, 7) + ' : ' + fmt(profit(data[d]));
    const del = document.createElement('button');
    del.textContent = 'حذف';
    del.onclick = () => {
      if (confirm('هل تريد حذف هذا اليوم؟')) { delete data[d]; Sync.mark(d); persist(); fill(); sync(); }
    };
    row.append(text, del);
    $('list').append(row);
  }
}
function fill() {
  const r = data[$('date').value];
  for (const k of ['sales', 'cost', 'exp']) $(k).value = r ? r[k] : '';
  $('msg').textContent = '';
  render();
}

$('form').onsubmit = e => {
  e.preventDefault();
  const date = $('date').value;
  const r = { sales: num($('sales').value), cost: num($('cost').value), exp: num($('exp').value) };
  if (Object.values(r).some(Number.isNaN)) { $('msg').textContent = 'اكتب أرقاماً فقط'; return; }
  if (data[date] && !confirm('هذا اليوم مسجل من قبل. هل تريد تغييره؟')) return;
  data[date] = r;
  Sync.mark(date);
  $('msg').textContent = persist() ? 'تم الحفظ ✓' : 'لم يتم الحفظ!';
  render();
  sync();
};
$('date').onchange = fill;

$('backup').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = 'shop-backup-' + today() + '.json';
  a.click();
};
$('restore').onclick = () => $('file').click();
$('file').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    const ok = d && Object.entries(d).every(([k, r]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(k) && ['sales', 'cost', 'exp'].every(f => Number.isFinite(r[f])));
    if (!ok) throw 0;
    if (confirm('الأيام الموجودة في النسخة ستعوض الأيام المسجلة. نتابع؟')) {
      Object.assign(data, d); Object.keys(d).forEach(Sync.mark); persist(); fill(); sync();
    }
  } catch (err) { alert('الملف غير صالح'); }
  e.target.value = '';
};

function sync() {
  $('login').hidden = !Sync.on || Sync.logged();
  Sync.run(data, status => {
    $('net').textContent = status;
    $('login').hidden = Sync.logged();
    persist(); render();
  });
}
$('login').onsubmit = async e => {
  e.preventDefault();
  try {
    await Sync.login($('email').value, $('pass').value);
    $('pass').value = ''; sync();
  } catch (err) { $('net').textContent = 'تعذر الدخول: تأكد من البريد وكلمة السر والإنترنت'; }
};
window.addEventListener('online', sync);

$('date').value = today();
fill();
sync();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
