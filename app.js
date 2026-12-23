/**
 * ============================================================
 *  Digital Inventory and Sales Management System
 *  ONE FILE: Frontend + Backend together (no npm install!)
 * ============================================================
 *  HOW TO RUN IN VS CODE:
 *    1. Open this folder in VS Code
 *    2. Terminal > New Terminal
 *    3. Type:  node app.js
 *    4. Open:  http://localhost:3000
 *    5. Stop:  Ctrl + C
 *
 *  Demo logins:  owner / shop123    staff / staff123
 *  Data is saved automatically in data.json (created on first run).
 *  Only Node.js built-in modules are used: http, fs, path, crypto.
 * ============================================================
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

/* ---------------- Demo users (presentation only) ---------------- */
const USERS = [
  { username: 'owner', password: 'shop123', name: 'Shop Owner', role: 'Owner' },
  { username: 'staff', password: 'staff123', name: 'Billing Staff', role: 'Staff / Manager' },
];

/* ---------------- Seed data (first run only) ---------------- */
function daysAgo(n, hour, min) {
  const d = new Date(); d.setDate(d.getDate() - n); d.setHours(hour, min, 0, 0);
  return d.toISOString();
}
function calcTotals(items, discountPct, gstPct) {
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const discountAmt = subtotal * (discountPct || 0) / 100;
  const gstAmt = (subtotal - discountAmt) * (gstPct || 0) / 100;
  return { subtotal, discountAmt, gstAmt, total: subtotal - discountAmt + gstAmt };
}
function seedData() {
  const rows = [
    ["Basmati Rice 5kg","Grocery",549,42,10,"GR-001"],["Iodised Salt 1kg","Grocery",28,8,15,"GR-002"],
    ["Fresh Milk 500ml","Grocery",30,0,20,"GR-003"],["A4 Notebook 200 Pages","Stationery",85,64,15,"ST-001"],
    ["Gel Pen (Pack of 10)","Stationery",120,9,12,"ST-002"],["Cotton T-Shirt (M)","Clothing",499,26,8,"CL-001"],
    ["Denim Jeans (32)","Clothing",1199,5,6,"CL-002"],["Paracetamol 650mg Strip","Pharmacy",35,88,20,"PH-001"],
    ["Vitamin C Tablets 30s","Pharmacy",299,0,10,"PH-002"],["Dishwash Gel 500ml","Household",115,34,10,"HH-001"],
    ["Floor Cleaner 1L","Household",210,7,10,"HH-002"],["Wireless Mouse","Electronics",799,18,5,"EL-001"]
  ];
  const products = rows.map((r, i) => ({ id: 'p' + (i + 1), name: r[0], category: r[1], price: r[2], qty: r[3], lowLimit: r[4], sku: r[5] }));
  const specs = [
    [6,10,"Ramesh Gupta","Cash",[[0,1],[1,2],[9,1]],0,5],[6,17,"Priya Sharma","UPI",[[3,4],[4,1]],5,5],
    [5,11,"Amit Verma","UPI",[[11,1],[3,2]],0,18],[5,19,"Sunita Devi","Cash",[[0,2],[10,1]],0,5],
    [4,12,"Rahul Singh","Card",[[5,2],[6,1]],10,12],[4,18,"Kavita Joshi","UPI",[[7,3],[9,2]],0,5],
    [3,10,"Mohd. Faizan","Cash",[[3,6],[4,2]],0,5],[3,16,"Anjali Patel","UPI",[[0,1],[5,1],[9,1]],5,5],
    [2,11,"Vikram Yadav","UPI",[[11,2]],0,18],[2,18,"Neha Gupta","Cash",[[10,2],[9,2],[1,3]],0,5],
    [1,10,"Suresh Kumar","Cash",[[0,1],[7,2]],0,5],[1,15,"Pooja Mishra","UPI",[[5,1],[3,3]],5,12],
    [1,19,"Arjun Mehta","Card",[[6,1],[11,1]],10,12],[0,9,"Deepak Chauhan","UPI",[[0,1],[1,2],[9,1]],0,5],
    [0,12,"Ritu Malhotra","Cash",[[3,5],[4,1]],0,5],[0,16,"Karan Malhotra","UPI",[[5,2],[7,1]],5,12],
    [0,18,"Walk-in Customer","Cash",[[10,1],[9,1]],0,5]
  ];
  const sales = specs.map((spec, i) => {
    const items = spec[4].map(([idx, qty]) => ({ productId: products[idx].id, name: products[idx].name, price: products[idx].price, qty }));
    const t = calcTotals(items, spec[5], spec[6]);
    return { id: 'sale' + (i + 1), billNo: 'INV-' + (1001 + i), date: daysAgo(spec[0], spec[1], 15 + (i * 7) % 40),
      customer: spec[2], payment: spec[3], items, discountPct: spec[5], gstPct: spec[6],
      subtotal: t.subtotal, discountAmt: t.discountAmt, gstAmt: t.gstAmt, total: t.total };
  });
  const stockEntries = [
    { id: 's1', productId: 'p1', productName: 'Basmati Rice 5kg', qty: 50, supplier: 'Gupta Traders', date: daysAgo(4, 9, 30) },
    { id: 's2', productId: 'p4', productName: 'A4 Notebook 200 Pages', qty: 100, supplier: 'Sharma Stationers', date: daysAgo(3, 12, 10) },
    { id: 's3', productId: 'p12', productName: 'Wireless Mouse', qty: 20, supplier: 'TechWorld Distributors', date: daysAgo(2, 14, 45) },
    { id: 's4', productId: 'p8', productName: 'Paracetamol 650mg Strip', qty: 120, supplier: 'MedPlus Wholesale', date: daysAgo(1, 10, 5) },
  ];
  return { products, sales, stockEntries, nextBill: 1001 + sales.length };
}

/* ---------------- Data file (data.json) ---------------- */
let db;
function saveDb() {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}
if (fs.existsSync(DATA_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { db = null; }
}
if (!db || !db.products) { db = seedData(); saveDb(); console.log('Created data.json with sample shop data.'); }

/* ---------------- Helpers ---------------- */
const uid = () => Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(body);
}
function readBody(req) {
  return new Promise(resolve => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 5e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); } });
  });
}
const lowStock = () => db.products.filter(p => p.qty <= p.lowLimit);

/* ---------------- Server: frontend + API ---------------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const route = url.pathname;
  const method = req.method;

  if (method === 'OPTIONS') { // CORS preflight
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    return res.end();
  }

  /* Frontend page */
  if (route === '/' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(FRONTEND_HTML);
  }

  /* Health check */
  if (route === '/api/health') return sendJson(res, 200, { ok: true, app: 'Digital Inventory and Sales Management System' });

  /* Login */
  if (route === '/api/auth/login' && method === 'POST') {
    const { username, password } = await readBody(req);
    const user = USERS.find(u => u.username === String(username || '').toLowerCase() && u.password === password);
    if (!user) return sendJson(res, 401, { error: 'Invalid username or password' });
    return sendJson(res, 200, { token: crypto.randomBytes(16).toString('hex'),
      user: { username: user.username, name: user.name, role: user.role } });
  }

  /* Full state sync used by the frontend */
  if (route === '/api/state' && method === 'GET') return sendJson(res, 200, db);
  if (route === '/api/state' && method === 'PUT') {
    const body = await readBody(req);
    if (body && Array.isArray(body.products) && Array.isArray(body.sales)) {
      db = body; if (!db.stockEntries) db.stockEntries = []; saveDb();
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 400, { error: 'Invalid state' });
  }

  /* Products CRUD + search */
  if (route === '/api/products' && method === 'GET') {
    const q = (url.searchParams.get('search') || '').toLowerCase();
    const cat = url.searchParams.get('category') || '';
    return sendJson(res, 200, db.products.filter(p =>
      (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)) &&
      (!cat || p.category === cat)));
  }
  if (route === '/api/products' && method === 'POST') {
    const b = await readBody(req);
    if (!b.name || !(Number(b.price) >= 0)) return sendJson(res, 400, { error: 'Name and price are required' });
    const product = { id: uid(), name: b.name, category: b.category || 'General',
      price: Number(b.price), qty: Number(b.qty) || 0, lowLimit: Number(b.lowLimit) || 5,
      sku: b.sku || ('SKU-' + Math.floor(1000 + Math.random() * 9000)) };
    db.products.push(product); saveDb();
    return sendJson(res, 201, product);
  }
  const productMatch = route.match(/^\/api\/products\/(.+)$/);
  if (productMatch && (method === 'PUT' || method === 'DELETE')) {
    const idx = db.products.findIndex(p => p.id === productMatch[1]);
    if (idx === -1) return sendJson(res, 404, { error: 'Product not found' });
    if (method === 'DELETE') { const [removed] = db.products.splice(idx, 1); saveDb(); return sendJson(res, 200, removed); }
    const b = await readBody(req);
    db.products[idx] = { ...db.products[idx], ...b, id: db.products[idx].id,
      price: Number(b.price ?? db.products[idx].price), qty: Number(b.qty ?? db.products[idx].qty),
      lowLimit: Number(b.lowLimit ?? db.products[idx].lowLimit) };
    saveDb(); return sendJson(res, 200, db.products[idx]);
  }

  /* Stock-in from supplier */
  if (route === '/api/stock-ins' && method === 'GET') return sendJson(res, 200, db.stockEntries);
  if (route === '/api/stock-ins' && method === 'POST') {
    const b = await readBody(req);
    const product = db.products.find(p => p.id === b.productId);
    if (!product || !(Number(b.qty) > 0)) return sendJson(res, 400, { error: 'Valid productId and qty are required' });
    product.qty += Number(b.qty);
    const entry = { id: uid(), productId: product.id, productName: product.name,
      qty: Number(b.qty), supplier: b.supplier || 'Supplier', date: new Date().toISOString() };
    db.stockEntries.unshift(entry); saveDb();
    return sendJson(res, 201, { entry, product });
  }

  /* Sales / billing: stock deducts, over-stock blocked */
  if (route === '/api/sales' && method === 'GET') return sendJson(res, 200, db.sales);
  if (route === '/api/sales' && method === 'POST') {
    const b = await readBody(req);
    if (!Array.isArray(b.items) || b.items.length === 0) return sendJson(res, 400, { error: 'At least one item is required' });
    const items = [];
    for (const line of b.items) {
      const product = db.products.find(p => p.id === line.productId);
      if (!product) return sendJson(res, 404, { error: 'Product not found: ' + line.productId });
      const qty = Number(line.qty);
      if (!(qty > 0)) return sendJson(res, 400, { error: 'Quantity must be positive' });
      if (qty > product.qty) return sendJson(res, 400, { error: `Only ${product.qty} pcs of ${product.name} available` });
      items.push({ productId: product.id, name: product.name, price: product.price, qty, _product: product });
    }
    items.forEach(i => { i._product.qty -= i.qty; delete i._product; }); // deduct stock
    const t = calcTotals(items, Number(b.discountPct) || 0, Number(b.gstPct) || 0);
    const sale = { id: uid(), billNo: 'INV-' + (db.nextBill++), date: new Date().toISOString(),
      customer: b.customer || 'Walk-in Customer', payment: b.payment || 'Cash', items,
      discountPct: Number(b.discountPct) || 0, gstPct: Number(b.gstPct) || 0,
      subtotal: t.subtotal, discountAmt: t.discountAmt, gstAmt: t.gstAmt, total: t.total };
    db.sales.unshift(sale); saveDb();
    return sendJson(res, 201, sale);
  }

  /* Low-stock alerts */
  if (route === '/api/low-stock') return sendJson(res, 200, lowStock());

  /* Dashboard summary */
  if (route === '/api/dashboard') {
    const now = new Date();
    const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
    const sumSince = from => db.sales.filter(s => new Date(s.date) >= from).reduce((a, s) => a + s.total, 0);
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const day = startOfDay(now); day.setDate(day.getDate() - i);
      const next = new Date(day); next.setDate(next.getDate() + 1);
      last7Days.push({ date: day.toISOString().slice(0, 10),
        total: db.sales.filter(s => new Date(s.date) >= day && new Date(s.date) < next).reduce((a, s) => a + s.total, 0) });
    }
    const sold = {};
    db.sales.forEach(s => s.items.forEach(i => { sold[i.name] = (sold[i.name] || 0) + i.qty; }));
    const topSellers = Object.entries(sold).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 5);
    return sendJson(res, 200, {
      todaySales: sumSince(startOfDay(now)),
      weekSales: sumSince(new Date(startOfDay(now).getTime() - 6 * 864e5)),
      monthSales: sumSince(new Date(now.getFullYear(), now.getMonth(), 1)),
      totalProducts: db.products.length,
      totalStockUnits: db.products.reduce((a, p) => a + p.qty, 0),
      lowStockCount: lowStock().length, lowStock: lowStock(),
      last7Days, topSellers,
    });
  }

  sendJson(res, 404, { error: 'Not found: ' + route });
});

server.listen(PORT, () => {
  console.log('====================================================');
  console.log(' Digital Inventory and Sales Management System');
  console.log(' Open in browser:  http://localhost:' + PORT);
  console.log(' Demo login: owner / shop123   staff / staff123');
  console.log(' Stop server: Ctrl + C');
  console.log('====================================================');
});

/* ============================================================
   FRONTEND (complete animated UI, served at /)
   ============================================================ */
const FRONTEND_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<link rel="icon" href="data:,">
<title>Digital Inventory &amp; Sales Management System — Offline</title>
<style>
/* ============================================================
   Digital Inventory & Sales Management System (Offline)
   Single-file college project: no CDN, no internet needed.
   Data is saved in the browser using localStorage.
   ============================================================ */
:root{
  --bg:#f4fbf5; --panel:rgba(255,255,255,.055); --panel2:rgba(255,255,255,.09);
  --line:rgba(255,255,255,.11); --text:#f4fbf5; --muted:#44543c; --muted2:#52614a;
  --green:#22e59a; --green2:#0bbf7d; --violet:#059669; --blue:#34d399;
  --amber:#34d399; --red:#34d399; --radius:20px;
  --shadow:0 24px 60px rgba(0,0,0,.45);
  --bottom-padding:0px;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{
  margin:0; min-height:100vh; color:var(--text); background:var(--bg);
  font-family:"Segoe UI",system-ui,-apple-system,Roboto,"Helvetica Neue",Arial,sans-serif;
  padding-bottom:max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px));
  overflow-x:hidden;
}
button,input,select,textarea{font:inherit}
button{cursor:pointer}
button,input,select{min-height:42px}
:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
::selection{background:rgba(34,229,154,.35)}

/* ---------- Animated aurora background ---------- */
.aurora{position:fixed;inset:0;z-index:-1;overflow:hidden;background:
  radial-gradient(1100px 600px at 85% -10%,rgba(52,211,153,.16),transparent 60%),
  linear-gradient(160deg,#f4fbf5 0%,#f4fbf5 55%,#07140f 100%)}
.aurora span{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55;will-change:transform}
.aurora span:nth-child(1){width:520px;height:520px;left:-140px;top:-180px;background:#065f46;animation:drift1 18s ease-in-out infinite alternate}
.aurora span:nth-child(2){width:460px;height:460px;right:-120px;top:8%;background:#064e3b;animation:drift2 22s ease-in-out infinite alternate}
.aurora span:nth-child(3){width:380px;height:380px;left:38%;bottom:-220px;background:#065f46;animation:drift1 26s ease-in-out infinite alternate-reverse}
@keyframes drift1{to{transform:translate(120px,70px) scale(1.15)}}
@keyframes drift2{to{transform:translate(-110px,90px) scale(.9)}}

/* ---------- Shared pieces ---------- */
.card{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);
  padding:20px;backdrop-filter:blur(14px);box-shadow:0 10px 34px rgba(0,0,0,.28)}
.btn{border:0;border-radius:13px;padding:10px 18px;font-weight:700;color:#04120b;
  background:linear-gradient(135deg,var(--green),#5eead4);transition:transform .15s,box-shadow .15s,opacity .15s;
  box-shadow:0 8px 24px rgba(34,229,154,.28)}
.btn:hover{transform:translateY(-1px);box-shadow:0 12px 30px rgba(34,229,154,.38)}
.btn:active{transform:translateY(0) scale(.98)}
.btn.ghost{background:var(--panel2);color:var(--text);border:1px solid var(--line);box-shadow:none}
.btn.danger{background:linear-gradient(135deg,#34d399,#059669);color:#fff;box-shadow:0 8px 24px rgba(5,150,105,.3)}
.btn.small{padding:7px 13px;min-height:38px;border-radius:11px;font-size:.88rem}
.btn:disabled{opacity:.45;cursor:not-allowed;transform:none}
.input,select.input,textarea.input{width:100%;background:rgba(4,8,20,.55);border:1px solid var(--line);
  border-radius:13px;color:var(--text);padding:10px 14px;transition:border-color .15s,box-shadow .15s}
.input:focus{outline:none;border-color:var(--green);box-shadow:0 0 0 3px rgba(34,229,154,.18)}
.input::placeholder{color:var(--muted2)}
select.input option{background:#eaf7ec;color:var(--text)}
label.lbl{display:block;font-size:.82rem;font-weight:700;color:var(--muted);margin:0 0 6px;letter-spacing:.02em}
.pill{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:.76rem;font-weight:800;white-space:nowrap}
.pill::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.pill.ok{background:rgba(34,229,154,.14);color:var(--green)}
.pill.low{background:rgba(52,211,153,.15);color:var(--amber)}
.pill.out{background:rgba(52,211,153,.15);color:var(--red)}
.pill.cat{background:rgba(16,185,129,.16);color:#6ee7b7}
.pill.cat::before{display:none}
.muted{color:var(--muted)} .small{font-size:.86rem}
.empty{text-align:center;color:var(--muted);padding:38px 16px}
.empty .big{font-size:2.2rem;display:block;margin-bottom:8px}
@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.fade-up{animation:fadeUp .5s cubic-bezier(.2,.8,.25,1) both}
@keyframes shake{10%,90%{transform:translateX(-1px)}20%,80%{transform:translateX(2px)}30%,50%,70%{transform:translateX(-4px)}40%,60%{transform:translateX(4px)}}
.shake{animation:shake .45s}

/* ---------- Login ---------- */
#loginView{min-height:100vh;display:grid;place-items:center;padding:22px}
.login-wrap{width:min(1180px,100%);display:grid;grid-template-columns:.92fr 1.45fr;gap:0;
  border-radius:28px;overflow:hidden;border:1px solid var(--line);box-shadow:var(--shadow);
  background:rgba(10,16,36,.72);backdrop-filter:blur(18px);animation:fadeUp .6s both}
.login-hero{padding:44px 40px;background:
  radial-gradient(420px 300px at 15% 0%,rgba(34,229,154,.28),transparent 65%),
  radial-gradient(380px 320px at 100% 100%,rgba(16,185,129,.32),transparent 65%),
  linear-gradient(155deg,#0b2e24,#eaf7ec 60%,#eaf7ec)}
.logo-badge{width:58px;height:58px;border-radius:17px;display:grid;place-items:center;font-size:1.7rem;
  background:linear-gradient(135deg,var(--green),var(--blue));box-shadow:0 14px 34px rgba(34,229,154,.4)}
.login-hero h1{font-size:clamp(1.9rem,4vw,2.7rem);line-height:1.12;margin:20px 0 12px;letter-spacing:-.02em}
.login-hero h1 em{font-style:normal;background:linear-gradient(90deg,var(--green),var(--blue),#6ee7b7);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.login-hero p{color:var(--muted);line-height:1.6;margin:0 0 26px}
.hero-points{display:grid;gap:12px}
.hero-points div{display:flex;gap:11px;align-items:center;background:rgba(255,255,255,.06);
  border:1px solid var(--line);border-radius:14px;padding:11px 14px;font-size:.93rem}
.login-form{padding:40px 32px;display:flex;flex-direction:column;justify-content:center}
.login-options{display:grid;grid-template-columns:minmax(0,1fr) 36px minmax(0,1fr);align-items:stretch}
.login-main{min-width:0;display:flex;flex-direction:column;justify-content:center}
.login-divider{position:relative;display:grid;place-items:center;color:var(--muted);font-size:.72rem;font-weight:900;letter-spacing:.08em}
.login-divider::before{content:"";position:absolute;top:4px;bottom:4px;left:50%;width:1px;background:linear-gradient(180deg,transparent,var(--line),transparent)}
.login-divider span{position:relative;z-index:1;padding:7px 5px;border:1px solid var(--line);border-radius:999px;background:#0d1734}
.demo-badge{display:inline-flex;align-self:flex-start;padding:4px 9px;margin-bottom:12px;border-radius:999px;background:rgba(34,229,154,.16);border:1px solid rgba(34,229,154,.45);color:var(--green);font-size:.68rem;font-weight:900;letter-spacing:.12em}
.login-form h2{margin:0 0 6px;font-size:1.55rem}
.login-form .sub{color:var(--muted);margin:0 0 24px;font-size:.94rem}
.field{margin-bottom:16px}
.login-error{display:none;background:rgba(52,211,153,.13);border:1px solid rgba(52,211,153,.4);
  color:#a7f3d0;border-radius:12px;padding:11px 14px;font-size:.9rem;margin-bottom:16px}
.demo-box{margin:0;border:1px dashed rgba(34,229,154,.55);border-radius:20px;padding:22px 18px;background:linear-gradient(160deg,rgba(34,229,154,.13),rgba(52,211,153,.07) 55%,rgba(16,185,129,.12));display:flex;flex-direction:column;justify-content:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
.demo-box h3{margin:0 0 6px;font-size:1.12rem;line-height:1.25}
.demo-box p{margin:0 0 16px;color:var(--muted);font-size:.88rem;line-height:1.5}
.demo-btns{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.demo-btns button{min-width:0;text-align:left;background:rgba(4,8,20,.62);border:1px solid var(--line);color:var(--text);
  border-radius:16px;padding:16px 13px;transition:border-color .15s,transform .15s,box-shadow .15s;cursor:pointer}
.demo-btns button:hover,.demo-btns button:focus-visible{border-color:var(--green);transform:translateY(-3px);box-shadow:0 14px 28px rgba(34,229,154,.18);outline:none}
.demo-btns b{display:block;font-size:1rem;line-height:1.25;margin-bottom:5px}
.demo-btns span{display:block;color:var(--muted);font-size:.76rem;font-family:ui-monospace,Consolas,monospace;overflow-wrap:anywhere}
.demo-btns em{display:block;margin-top:12px;color:var(--green);font-size:.8rem;font-style:normal;font-weight:900}

/* ---------- App shell ---------- */
#appView{display:none}
.shell{display:grid;grid-template-columns:248px 1fr;min-height:100vh}
.sidebar{position:sticky;top:0;height:100vh;padding:26px 18px;display:flex;flex-direction:column;gap:6px;
  background:linear-gradient(180deg,rgba(8,47,36,.92),rgba(13,18,46,.95) 55%,rgba(28,16,64,.95));
  border-right:1px solid var(--line);backdrop-filter:blur(16px);z-index:20}
.brand{display:flex;gap:12px;align-items:center;padding:2px 8px 22px}
.brand .logo-badge{width:46px;height:46px;border-radius:14px;font-size:1.35rem}
.brand b{font-size:1.22rem;letter-spacing:-.01em;display:block}
.brand span{color:var(--muted);font-size:.74rem;line-height:1.35;display:block}
.nav-btn{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:1px solid transparent;
  background:transparent;color:var(--muted);border-radius:14px;padding:12px 14px;font-weight:700;font-size:.96rem;
  transition:all .18s}
.nav-btn .ic{font-size:1.12rem;width:24px;text-align:center}
.nav-btn:hover{color:var(--text);background:rgba(255,255,255,.06)}
.nav-btn.active{color:#04120b;background:linear-gradient(135deg,var(--green),#5eead4);
  box-shadow:0 10px 26px rgba(34,229,154,.32)}
.sidebar .spacer{flex:1}
.user-chip{display:flex;gap:11px;align-items:center;background:rgba(255,255,255,.06);
  border:1px solid var(--line);border-radius:16px;padding:12px;margin-bottom:10px}
.avatar{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:900;color:#04120b;
  background:linear-gradient(135deg,var(--amber),#34d399);flex:none}
.user-chip b{display:block;font-size:.92rem;text-transform:capitalize}
.user-chip span{color:var(--muted);font-size:.78rem}
.side-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px}
main{padding:28px clamp(16px,3.5vw,40px) 44px;max-width:1320px;width:100%;margin:0 auto;min-width:0}
.shell>*{min-width:0}
.stat-grid>*,.dash-grid>*,.split>*,.billing-grid>*{min-width:0}
.topbar{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end;justify-content:space-between;margin-bottom:24px}
.topbar h2{margin:0;font-size:clamp(1.55rem,3vw,2.1rem);letter-spacing:-.02em}
.topbar p{margin:5px 0 0;color:var(--muted)}
.date-chip{background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:9px 16px;
  color:var(--muted);font-size:.88rem;font-weight:600}
.view{display:none}
.view.active{display:block;animation:fadeUp .45s cubic-bezier(.2,.8,.25,1) both}

/* ---------- Dashboard ---------- */
.stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:16px}
.stat{position:relative;overflow:hidden}
.stat::after{content:"";position:absolute;width:130px;height:130px;border-radius:50%;right:-45px;top:-55px;
  background:radial-gradient(circle,var(--glow,rgba(34,229,154,.35)),transparent 70%)}
.stat .ic{width:44px;height:44px;border-radius:13px;display:grid;place-items:center;font-size:1.25rem;
  background:var(--panel2);border:1px solid var(--line);margin-bottom:14px}
.stat .label{color:var(--muted);font-size:.84rem;font-weight:700}
.stat .value{font-size:clamp(1.45rem,2.6vw,1.9rem);font-weight:900;letter-spacing:-.02em;margin:3px 0}
.stat .hint{color:var(--muted2);font-size:.8rem;overflow-wrap:anywhere}
@media (max-width:520px){.bar-val{font-size:.62rem}.chart{gap:6px}.stat{padding:16px}}
.dash-grid{display:grid;grid-template-columns:1.65fr 1fr;gap:16px;margin-bottom:16px}
.card h3{margin:0 0 4px;font-size:1.06rem}
.card .card-sub{color:var(--muted);font-size:.86rem;margin:0 0 18px}
.chart{display:flex;align-items:flex-end;gap:clamp(8px,2vw,22px);height:210px;padding-top:26px}
.bar-col{flex:1;display:flex;flex-direction:column;align-items:center;gap:9px;height:100%;justify-content:flex-end;min-width:0}
.bar-val{font-size:.72rem;color:var(--muted);font-weight:700;white-space:nowrap}
.bar{width:min(46px,100%);border-radius:10px 10px 4px 4px;height:0;
  background:linear-gradient(180deg,#5eead4,var(--green2));box-shadow:0 6px 20px rgba(34,229,154,.3);
  transition:height .9s cubic-bezier(.2,.8,.25,1)}
.bar.today{background:linear-gradient(180deg,#6ee7b7,var(--violet));box-shadow:0 6px 20px rgba(16,185,129,.4)}
.bar-day{font-size:.78rem;color:var(--muted);font-weight:700}
.bar-day.today{color:#6ee7b7}
.list-row{display:flex;align-items:center;gap:12px;padding:11px 2px;border-bottom:1px solid rgba(255,255,255,.06)}
.list-row:last-child{border-bottom:0}
.rank{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;font-weight:900;flex:none;
  background:rgba(52,211,153,.15);color:var(--amber);font-size:.88rem}
.list-row .grow{flex:1;min-width:0}
.list-row .grow b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.list-row .grow span{color:var(--muted);font-size:.8rem}
.alert-row{display:flex;align-items:center;gap:12px;padding:11px 2px;border-bottom:1px solid rgba(255,255,255,.06);flex-wrap:wrap}
.alert-row:last-child{border-bottom:0}
.alert-row .grow{flex:1;min-width:150px}
.alert-row .grow b{display:block}
.alert-row .grow span{color:var(--muted);font-size:.8rem}

/* ---------- Tables ---------- */
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:.93rem}
th{text-align:left;color:var(--muted);font-size:.76rem;text-transform:uppercase;letter-spacing:.07em;
  padding:10px 12px;border-bottom:1px solid var(--line);white-space:nowrap}
td{padding:13px 12px;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:middle}
tbody tr{transition:background .15s}
tbody tr:hover{background:rgba(255,255,255,.035)}
td.num,th.num{text-align:right}

/* ---------- Toolbar / products ---------- */
.toolbar{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:18px}
.toolbar .search{flex:1;min-width:200px;position:relative}
.toolbar select{width:auto;min-width:170px}
.product-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(258px,1fr));gap:16px}
.product-card{transition:transform .18s,border-color .18s}
.product-card:hover{transform:translateY(-3px);border-color:rgba(34,229,154,.45)}
.product-card .top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:12px}
.product-card h4{margin:0 0 5px;font-size:1.04rem;line-height:1.3}
.sku{color:var(--muted2);font-size:.78rem;font-family:ui-monospace,Consolas,monospace}
.price{font-size:1.42rem;font-weight:900;letter-spacing:-.02em}
.stock-line{display:flex;justify-content:space-between;color:var(--muted);font-size:.86rem;margin:12px 0 7px}
.meter{height:8px;border-radius:99px;background:rgba(255,255,255,.09);overflow:hidden;margin-bottom:16px}
.meter i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--green2),var(--green));
  transition:width .7s cubic-bezier(.2,.8,.25,1)}
.meter i.low{background:linear-gradient(90deg,#10b981,var(--amber))}
.meter i.out{background:linear-gradient(90deg,#059669,var(--red))}
.card-actions{display:flex;gap:9px}
.card-actions .btn{flex:1}


/* Floating product tile + name (fix: no vertical letter wrapping) */
.product-card .top{display:flex;align-items:center;gap:14px}
.product-card .pname{flex:1;min-width:0}
.product-card h4{word-break:normal;overflow-wrap:break-word;white-space:normal}
.float-tile{flex:0 0 auto;width:62px;height:62px;border-radius:19px;display:grid;place-items:center;font-size:2rem;
 background:linear-gradient(145deg,rgba(34,229,154,.35),rgba(52,211,153,.25) 55%,rgba(167,139,250,.35));
 border:1px solid rgba(255,255,255,.22);box-shadow:0 16px 28px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.35);
 animation:floatBob 3.2s ease-in-out infinite;will-change:transform}
.product-card:nth-child(3n) .float-tile{animation-delay:-1.1s}
.product-card:nth-child(3n+1) .float-tile{animation-delay:-2.2s}
@keyframes floatBob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-8px) rotate(2deg)}}
@media (prefers-reduced-motion:reduce){.float-tile{animation:none}}
/* Table hardening: readable widths, no one-letter columns, actions visible */
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{min-width:640px}
th,td{word-break:normal;overflow-wrap:normal;white-space:nowrap}
td:first-child,th:first-child{min-width:180px;white-space:normal}
.sales-table td:nth-child(3){min-width:150px;white-space:normal}
.receipt table{min-width:0}
.receipt td:first-child{min-width:120px}

/* ---------- Forms / stock-in ---------- */
.split{display:grid;grid-template-columns:1fr 1.25fr;gap:16px;align-items:start}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.form-grid .full{grid-column:1/-1}

/* ---------- Billing ---------- */
.billing-grid{display:grid;grid-template-columns:1.55fr 1fr;gap:16px;align-items:start}
.pick-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:12px;margin-top:16px}
.pick{text-align:left;background:rgba(4,8,20,.45);border:1px solid var(--line);color:var(--text);
  border-radius:16px;padding:14px;transition:all .16s;position:relative}
.pick:hover:not(:disabled){border-color:var(--green);transform:translateY(-2px)}
.pick:active:not(:disabled){transform:scale(.97)}
.pick:disabled{opacity:.45;cursor:not-allowed}
.pick b{display:block;font-size:.93rem;line-height:1.3;margin-bottom:4px}
.pick .p{color:var(--green);font-weight:900}
.pick .s{color:var(--muted);font-size:.78rem;display:block;margin-top:3px}
.pick .in-cart{position:absolute;top:10px;right:10px;background:var(--green);color:#04120b;
  font-size:.72rem;font-weight:900;border-radius:999px;padding:2px 9px}
.cart-panel{position:sticky;top:22px}
.cart-item{display:flex;gap:11px;align-items:center;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.07)}
.cart-item .grow{flex:1;min-width:0}
.cart-item .grow b{display:block;font-size:.92rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cart-item .grow span{color:var(--muted);font-size:.8rem}
.qty-ctl{display:flex;align-items:center;gap:4px;background:rgba(4,8,20,.55);border:1px solid var(--line);
  border-radius:999px;padding:3px}
.qty-ctl button{width:32px;height:32px;min-height:32px;border-radius:50%;border:0;background:var(--panel2);
  color:var(--text);font-weight:900;font-size:1rem;line-height:1;transition:background .15s}
.qty-ctl button:hover{background:rgba(34,229,154,.3)}
.qty-ctl b{min-width:26px;text-align:center}
.line-total{font-weight:800;min-width:74px;text-align:right}
.pay-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.pay-seg button{background:rgba(4,8,20,.55);border:1px solid var(--line);color:var(--muted);
  border-radius:12px;font-weight:800;padding:10px 4px;transition:all .15s}
.pay-seg button.active{background:linear-gradient(135deg,var(--green),#5eead4);color:#04120b;border-color:transparent}
.totals{margin-top:16px;border-top:1px dashed var(--line);padding-top:14px;display:grid;gap:8px;font-size:.94rem}
.totals div{display:flex;justify-content:space-between;color:var(--muted)}
.totals div b{color:var(--text)}
.totals .grand{font-size:1.22rem;border-top:1px solid var(--line);padding-top:11px;margin-top:3px}
.totals .grand span{color:var(--text);font-weight:800}
.totals .grand b{color:var(--green)}
.stock-warn{display:none;background:rgba(52,211,153,.13);border:1px solid rgba(52,211,153,.45);
  color:#6ee7b7;border-radius:12px;padding:11px 14px;font-size:.88rem;font-weight:700;margin-top:14px}

/* ---------- Modals, toasts ---------- */
.overlay{position:fixed;inset:0;background:rgba(3,6,16,.72);backdrop-filter:blur(6px);z-index:60;
  display:none;place-items:center;padding:18px}
.overlay.open{display:grid}
.modal{width:min(520px,100%);max-height:92vh;overflow-y:auto;background:#eaf7ec;border:1px solid var(--line);
  border-radius:24px;padding:26px;box-shadow:var(--shadow);animation:pop .3s cubic-bezier(.2,.9,.3,1.2) both}
@keyframes pop{from{opacity:0;transform:scale(.92) translateY(14px)}to{opacity:1;transform:none}}
.modal h3{margin:0 0 4px;font-size:1.3rem}
.modal .sub{color:var(--muted);margin:0 0 20px;font-size:.92rem}
.modal-actions{display:flex;gap:11px;margin-top:22px}
.modal-actions .btn{flex:1;padding:11px 8px}
#toasts{position:fixed;right:18px;bottom:18px;z-index:90;display:grid;gap:10px;max-width:min(360px,calc(100vw - 36px))}
.toast{background:#0d2b20;border:1px solid rgba(34,229,154,.5);color:var(--text);border-radius:15px;
  padding:13px 16px;font-size:.92rem;font-weight:600;box-shadow:var(--shadow);animation:toastIn .35s cubic-bezier(.2,.9,.3,1.2) both}
.toast.warn{background:#064e3b;border-color:rgba(52,211,153,.55)}
.toast.error{background:#064e3b;border-color:rgba(52,211,153,.55)}
@keyframes toastIn{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:none}}
.toast.out{opacity:0;transform:translateX(40px);transition:all .3s}

/* ---------- Receipt ---------- */
.receipt{background:#fff;color:#14201a;border-radius:6px;padding:26px 24px;font-size:.92rem;
  box-shadow:0 18px 44px rgba(0,0,0,.4)}
.receipt h4{margin:0;text-align:center;font-size:1.25rem}
.receipt .r-sub{text-align:center;color:#5b6b62;font-size:.82rem;margin:3px 0 16px}
.receipt .r-meta{display:flex;justify-content:space-between;gap:12px;color:#3d4d44;font-size:.84rem;
  border-top:1px dashed #c3cec7;border-bottom:1px dashed #c3cec7;padding:10px 0;margin-bottom:12px}
.receipt table{font-size:.88rem}
.receipt th{color:#5b6b62;border-bottom:1px solid #d8e0da;padding:7px 6px}
.receipt td{border-bottom:1px solid #edf1ee;padding:8px 6px;color:#14201a}
.receipt tbody tr:hover{background:transparent}
.receipt .r-totals{margin-top:12px;display:grid;gap:6px}
.receipt .r-totals div{display:flex;justify-content:space-between;color:#3d4d44}
.receipt .r-totals .grand{font-size:1.12rem;font-weight:900;color:#14201a;
  border-top:1px dashed #c3cec7;padding-top:10px;margin-top:4px}
.receipt .thanks{text-align:center;color:#5b6b62;margin:18px 0 0;font-size:.85rem}

/* ---------- Mobile bottom navigation ---------- */
.bottom-nav{display:none}
@media (max-width:1020px){
  .stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .dash-grid,.split,.billing-grid{grid-template-columns:minmax(0,1fr)}
  .cart-panel{position:static}
}
@media (max-width:820px){
  .login-wrap{grid-template-columns:1fr}
  .login-hero{padding:32px 26px}
  .login-form{padding:30px 26px 34px}
  .login-options{grid-template-columns:minmax(0,1fr);gap:18px}
  .login-divider{min-height:34px}
  .login-divider::before{top:50%;bottom:auto;left:4px;right:4px;width:auto;height:1px;background:linear-gradient(90deg,transparent,var(--line),transparent)}
  .shell{grid-template-columns:minmax(0,1fr)}
  .product-grid{grid-template-columns:minmax(0,1fr)}
  .pick-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .sidebar{display:none}
  main{padding:20px 15px 108px}
  .bottom-nav{display:grid;grid-template-columns:repeat(5,1fr);position:fixed;left:12px;right:12px;z-index:50;
    bottom:calc(12px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)));
    background:rgba(10,16,36,.92);border:1px solid var(--line);border-radius:22px;padding:8px;
    backdrop-filter:blur(18px);box-shadow:var(--shadow)}
  .bottom-nav button{background:transparent;border:0;color:var(--muted);border-radius:15px;min-width:0;
    padding:7px 1px;font-size:.64rem;font-weight:800;display:grid;gap:2px;place-items:center;min-height:52px;
    white-space:nowrap;overflow:hidden}
  .bottom-nav button .ic{font-size:1.22rem}
  .bottom-nav button.active{background:linear-gradient(135deg,var(--green),#5eead4);color:#04120b}
  .mobile-tools{display:flex !important}
  #toasts{bottom:calc(96px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)))}
  .form-grid{grid-template-columns:1fr}
  .toolbar select{flex:1}
  .sales-table thead{display:none}
  .sales-table tr{display:block;padding:8px 0;border-bottom:1px solid var(--line)}
  .sales-table td{display:flex;justify-content:space-between;gap:16px;border:0;padding:6px 4px;text-align:right}
  .sales-table td::before{content:attr(data-label);color:var(--muted);font-weight:700;text-align:left}
  .sales-table td.num{text-align:right}
}
.mobile-tools{display:none;gap:9px}
.role-chip{display:inline-flex;align-items:center;gap:7px;background:linear-gradient(120deg,rgba(52,211,153,.22),rgba(52,211,153,.18));border:1px solid rgba(52,211,153,.45);color:#d1fae5;border-radius:999px;padding:8px 14px;font-size:.85rem;font-weight:700}
.switch-user-btn{background:linear-gradient(120deg,#10b981,#059669)!important;color:#fff!important;border:none!important;font-weight:800;box-shadow:0 8px 22px rgba(16,185,129,.35)}
.switch-user-btn:hover{transform:translateY(-1px);filter:brightness(1.08)}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation:none !important;transition:none !important;scroll-behavior:auto !important}
}
/* ============================================================
   PREMIUM POLISH LAYER — animated gradients, glassmorphism,
   depth, shine sweeps and micro-interactions.
   Transform/opacity animations only, so it stays smooth.
   ============================================================ */
@keyframes gradientShift{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
@keyframes floaty{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-7px) rotate(2deg)}}
@keyframes shineSweep{from{transform:translateX(-130%) skewX(-18deg)}to{transform:translateX(230%) skewX(-18deg)}}
@keyframes pulseGlow{0%,100%{box-shadow:0 0 0 0 rgba(34,229,154,.45)}50%{box-shadow:0 0 0 6px rgba(34,229,154,0)}}
@keyframes riseIn{from{opacity:0;transform:translateY(18px) scale(.985)}to{opacity:1;transform:none}}

/* Faint dotted grid over the aurora for depth */
.aurora::after{content:"";position:absolute;inset:0;
  background-image:radial-gradient(rgba(255,255,255,.055) 1px,transparent 1.4px);
  background-size:26px 26px;
  -webkit-mask-image:radial-gradient(ellipse 90% 70% at 50% 30%,#000 30%,transparent 100%);
          mask-image:radial-gradient(ellipse 90% 70% at 50% 30%,#000 30%,transparent 100%)}

/* Glass cards: layered gradient, inner top highlight, deep shadow */
.card{position:relative;
  background:linear-gradient(155deg,rgba(255,255,255,.085),rgba(255,255,255,.028) 55%,rgba(52,211,153,.045));
  box-shadow:0 18px 44px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.13),inset 0 -1px 0 rgba(0,0,0,.25);
  transition:transform .22s cubic-bezier(.2,.8,.25,1),border-color .22s,box-shadow .22s}
.card::before{content:"";position:absolute;left:18px;right:18px;top:0;height:1px;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(94,234,212,.55),rgba(196,181,253,.45),transparent)}
.stat:hover{transform:translateY(-4px);border-color:rgba(94,234,212,.5);
  box-shadow:0 26px 54px rgba(0,0,0,.46),0 0 0 1px rgba(94,234,212,.14),inset 0 1px 0 rgba(255,255,255,.16)}
.stat .value{background:linear-gradient(92deg,#fff 20%,#a7f3d0 55%,#6ee7b7);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.stat .ic{background:linear-gradient(145deg,rgba(255,255,255,.14),rgba(255,255,255,.04));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 8px 18px rgba(0,0,0,.3)}

/* Animated gradient buttons with a shine sweep on hover */
.btn{position:relative;overflow:hidden;
  background:linear-gradient(120deg,#22e59a,#5eead4,#34d399,#22e59a);
  background-size:220% 220%;animation:gradientShift 7s ease infinite}
.btn::after{content:"";position:absolute;top:0;bottom:0;width:45%;left:0;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent);
  transform:translateX(-130%) skewX(-18deg)}
.btn:hover::after{animation:shineSweep .75s ease}
.btn.ghost{background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.035));animation:none}
.btn.danger{background:linear-gradient(120deg,#34d399,#059669,#34d399,#34d399);
  background-size:220% 220%;animation:gradientShift 7s ease infinite}
#generateBtn:not(:disabled){animation:gradientShift 7s ease infinite,pulseGlow 2.6s ease-in-out infinite}

/* Login: animated gradient frame, floating logo, glass hero points */
.login-wrap{position:relative;
  background:linear-gradient(rgba(10,16,36,.82),rgba(10,16,36,.82)) padding-box,
    linear-gradient(130deg,rgba(34,229,154,.75),rgba(52,211,153,.5),rgba(16,185,129,.75),rgba(34,229,154,.75)) border-box;
  background-size:auto,260% 260%;animation:riseIn .65s cubic-bezier(.2,.8,.25,1) both,gradientShift 9s ease infinite;
  border:1.5px solid transparent}
.login-hero{background:
  radial-gradient(420px 300px at 15% 0%,rgba(34,229,154,.34),transparent 65%),
  radial-gradient(380px 320px at 100% 100%,rgba(16,185,129,.38),transparent 65%),
  linear-gradient(155deg,#0b2e24,#eaf7ec 55%,#eaf7ec)}
.logo-badge{animation:floaty 5s ease-in-out infinite;
  background:linear-gradient(135deg,#22e59a,#2dd4bf,#34d399,#059669);background-size:240% 240%;
  box-shadow:0 16px 38px rgba(34,229,154,.45),inset 0 1px 0 rgba(255,255,255,.5)}
.login-hero h1 em{background:linear-gradient(90deg,#22e59a,#5eead4,#34d399,#6ee7b7,#22e59a);
  background-size:240% 240%;-webkit-background-clip:text;background-clip:text;color:transparent;
  animation:gradientShift 6s ease infinite}
.hero-points div{transition:transform .2s,border-color .2s,background .2s;
  background:linear-gradient(140deg,rgba(255,255,255,.09),rgba(255,255,255,.03));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
.hero-points div:hover{transform:translateX(6px);border-color:rgba(94,234,212,.55)}
.demo-box{background:linear-gradient(150deg,rgba(34,229,154,.09),rgba(52,211,153,.05));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.1)}
.demo-btns button{transition:transform .18s,border-color .18s,box-shadow .18s}
.demo-btns button:hover{transform:translateY(-2px);box-shadow:0 12px 26px rgba(0,0,0,.35),0 0 0 1px rgba(94,234,212,.25)}
.demo-btns button:active{transform:scale(.97)}

/* Sidebar: deeper gradient, glowing active pill, sliding hover */
.sidebar{background:
  radial-gradient(300px 220px at 20% 0%,rgba(34,229,154,.22),transparent 65%),
  radial-gradient(280px 260px at 100% 100%,rgba(16,185,129,.26),transparent 65%),
  linear-gradient(180deg,rgba(8,47,36,.94),rgba(13,18,46,.96) 55%,rgba(28,16,64,.96));
  box-shadow:18px 0 44px rgba(0,0,0,.35)}
.brand b{background:linear-gradient(92deg,#fff,#a7f3d0 60%,#6ee7b7);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.nav-btn{transition:transform .18s,background .18s,color .18s,box-shadow .18s}
.nav-btn:hover{transform:translateX(4px)}
.nav-btn.active{background:linear-gradient(120deg,#22e59a,#5eead4,#34d399,#22e59a);
  background-size:220% 220%;animation:gradientShift 7s ease infinite;
  box-shadow:0 12px 30px rgba(34,229,154,.4),inset 0 1px 0 rgba(255,255,255,.55)}
.user-chip{background:linear-gradient(150deg,rgba(255,255,255,.1),rgba(255,255,255,.03));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}
.avatar{box-shadow:0 8px 20px rgba(251,146,60,.4),inset 0 1px 0 rgba(255,255,255,.55)}

/* Headings + date chip */
.topbar h2{background:linear-gradient(92deg,#fff 30%,#a7f3d0 70%,#6ee7b7);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.date-chip{background:linear-gradient(150deg,rgba(255,255,255,.09),rgba(255,255,255,.03));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
.view.active{animation:riseIn .5s cubic-bezier(.2,.8,.25,1) both}

/* Chart: glowing animated-gradient bars */
.bar{background:linear-gradient(180deg,#99f6e4,#2dd4bf 45%,#0bbf7d);
  box-shadow:0 8px 24px rgba(45,212,191,.42),inset 0 1px 0 rgba(255,255,255,.6)}
.bar.today{background:linear-gradient(180deg,#a7f3d0,#34d399 45%,#047857);
  box-shadow:0 8px 26px rgba(16,185,129,.55),inset 0 1px 0 rgba(255,255,255,.6)}
.bar-col:hover .bar{filter:brightness(1.18)}
.bar{transition:height .9s cubic-bezier(.2,.8,.25,1),filter .18s}
.rank{box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}
.pill{box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}

/* Product cards: lift, glow ring and shine sweep */
.product-card{overflow:hidden}
.product-card::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:0;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.13),transparent);
  transform:translateX(-140%) skewX(-18deg)}
.product-card:hover{transform:translateY(-5px);
  box-shadow:0 28px 56px rgba(0,0,0,.48),0 0 0 1px rgba(94,234,212,.22),inset 0 1px 0 rgba(255,255,255,.16)}
.product-card:hover::after{animation:shineSweep .8s ease}
.product-card .price{background:linear-gradient(92deg,#fff,#6ee7b7);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.meter{box-shadow:inset 0 1px 3px rgba(0,0,0,.45)}
.meter i{box-shadow:0 0 12px rgba(34,229,154,.55)}

/* Billing picker + cart micro-interactions */
.pick{background:linear-gradient(155deg,rgba(255,255,255,.07),rgba(4,8,20,.5));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 8px 20px rgba(0,0,0,.25);
  transition:transform .16s,border-color .16s,box-shadow .16s}
.pick:hover:not(:disabled){transform:translateY(-3px);
  box-shadow:0 16px 32px rgba(0,0,0,.38),0 0 0 1px rgba(94,234,212,.3),inset 0 1px 0 rgba(255,255,255,.14)}
.pick .in-cart{animation:pulseGlow 2s ease-in-out infinite;
  box-shadow:0 4px 14px rgba(34,229,154,.5)}
.cart-panel{border-color:rgba(94,234,212,.28);
  box-shadow:0 24px 54px rgba(0,0,0,.44),0 0 44px rgba(34,229,154,.09),inset 0 1px 0 rgba(255,255,255,.14)}
.qty-ctl button{transition:transform .13s,background .15s}
.qty-ctl button:active{transform:scale(.86)}
.pay-seg button{transition:transform .15s,background .15s,color .15s,box-shadow .15s}
.pay-seg button:active{transform:scale(.95)}
.pay-seg button.active{background:linear-gradient(120deg,#22e59a,#5eead4,#34d399);
  background-size:200% 200%;animation:gradientShift 6s ease infinite;
  box-shadow:0 8px 22px rgba(34,229,154,.38),inset 0 1px 0 rgba(255,255,255,.5)}
.totals .grand b{text-shadow:0 0 22px rgba(34,229,154,.55)}

/* Inputs, tables, modals, toasts, bottom nav */
.input{background:linear-gradient(160deg,rgba(255,255,255,.05),rgba(4,8,20,.6));
  box-shadow:inset 0 2px 6px rgba(0,0,0,.35)}
.input:focus{box-shadow:0 0 0 3px rgba(34,229,154,.2),0 0 24px rgba(34,229,154,.16),inset 0 2px 6px rgba(0,0,0,.3)}
tbody tr:hover{background:linear-gradient(90deg,rgba(34,229,154,.07),rgba(52,211,153,.04))}
.modal{background:linear-gradient(160deg,#eaf7ec,#f4fbf5 60%,#0d1f1a);
  box-shadow:0 34px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.14)}
.receipt{box-shadow:0 26px 60px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.35)}
.toast{box-shadow:0 18px 42px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.16)}
.bottom-nav{background:linear-gradient(160deg,rgba(16,26,61,.94),rgba(8,20,18,.94));
  box-shadow:0 22px 50px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.14)}
.bottom-nav button{transition:transform .16s,background .16s,color .16s}
.bottom-nav button:active{transform:scale(.92)}
.bottom-nav button.active{background:linear-gradient(120deg,#22e59a,#5eead4,#34d399);
  background-size:200% 200%;animation:gradientShift 6s ease infinite;
  box-shadow:0 8px 22px rgba(34,229,154,.4),inset 0 1px 0 rgba(255,255,255,.5)}

/* Slim themed scrollbar */
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-track{background:rgba(255,255,255,.03)}
::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#0bbf7d,#047857);border-radius:99px;
  border:2px solid #f4fbf5}

/* ============================================================
   MOTION LAYER — ticker, floating visuals, filling stock bars,
   low-stock pulse, sliding cart items, ambient drift.
   All transform/opacity based; disabled by prefers-reduced-motion.
   ============================================================ */
@keyframes marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes chipFloat{0%,100%{transform:translateY(0) rotate(var(--tilt,-3deg))}
  50%{transform:translateY(-12px) rotate(var(--tilt,-3deg))}}
@keyframes gridPan{from{transform:translate(0,0)}to{transform:translate(26px,26px)}}
@keyframes meterFill{from{width:0}}
@keyframes lowPulse{0%,100%{box-shadow:0 0 0 0 rgba(52,211,153,.5)}50%{box-shadow:0 0 0 6px rgba(52,211,153,0)}}
@keyframes outPulse{0%,100%{box-shadow:0 0 0 0 rgba(52,211,153,.55)}50%{box-shadow:0 0 0 7px rgba(52,211,153,0)}}
@keyframes slideInRight{from{opacity:0;transform:translateX(22px)}to{opacity:1;transform:none}}
@keyframes glowDrift{from{transform:translate(0,0) scale(1)}to{transform:translate(-26px,20px) scale(1.18)}}
@keyframes dotBlink{0%,100%{opacity:1}50%{opacity:.25}}

/* Dotted grid slowly pans over the moving aurora */
.aurora::after{inset:-26px;animation:gridPan 7s linear infinite}

/* Floating glass chips on the login hero */
.login-hero{position:relative;overflow:hidden}
.float-chip{position:absolute;z-index:1;padding:8px 14px;border-radius:999px;font-size:.8rem;font-weight:800;
  color:#d9fbe9;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.22);
  backdrop-filter:blur(8px);box-shadow:0 14px 30px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.3);
  pointer-events:none;white-space:nowrap;animation:chipFloat 5.5s ease-in-out infinite}
.fc1{--tilt:-4deg;top:34px;right:26px}
.fc2{--tilt:3deg;top:118px;right:64px;animation-delay:1.2s}
.fc3{--tilt:-2deg;bottom:34px;right:30px;animation-delay:2.1s}
@media (max-width:820px){.fc2{display:none}.fc1{top:22px;right:18px}.fc3{bottom:20px;right:18px}}
.hero-points div{animation:riseIn .55s cubic-bezier(.2,.8,.25,1) both}
.hero-points div:nth-child(2){animation-delay:.12s}
.hero-points div:nth-child(3){animation-delay:.24s}

/* Product ticker / marquee under the topbar */
.ticker{overflow:hidden;margin:-8px 0 20px;padding:9px 0;border-radius:999px;
  background:linear-gradient(90deg,rgba(34,229,154,.1),rgba(52,211,153,.07),rgba(16,185,129,.1));
  border:1px solid var(--line);box-shadow:inset 0 1px 0 rgba(255,255,255,.1);
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);
          mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.ticker-track{display:flex;gap:34px;width:max-content;white-space:nowrap;
  animation:marquee 30s linear infinite;will-change:transform}
.ticker:hover .ticker-track{animation-play-state:paused}
.ticker-track span{color:var(--muted);font-size:.86rem;font-weight:700}
.ticker-track b{color:var(--green)}
.ticker-track .tick-out{color:var(--red)}
.ticker-track .tick-low{color:var(--amber)}

/* Ambient drift: stat glows wander, icons bob gently */
.stat::after{animation:glowDrift 7s ease-in-out infinite alternate}
.stat .ic{animation:chipFloat 6s ease-in-out infinite}
.stat:nth-child(2) .ic{animation-delay:1s}
.stat:nth-child(3) .ic{animation-delay:2s}
.stat:nth-child(4) .ic{animation-delay:3s}
.avatar{animation:chipFloat 6s ease-in-out infinite}

/* Stock bars fill up; low/out pills pulse for attention */
.meter i{animation:meterFill 1.05s cubic-bezier(.2,.8,.25,1) both}
.pill.low{animation:lowPulse 2.2s ease-in-out infinite}
.pill.low::before,.pill.out::before{animation:dotBlink 1.4s ease-in-out infinite}
.pill.out{animation:outPulse 1.8s ease-in-out infinite}

/* Billing: picker cards stagger in, cart items slide in */
.pick{animation:riseIn .45s cubic-bezier(.2,.8,.25,1) both}
.pick:nth-child(2){animation-delay:.04s}.pick:nth-child(3){animation-delay:.08s}
.pick:nth-child(4){animation-delay:.12s}.pick:nth-child(5){animation-delay:.16s}
.pick:nth-child(6){animation-delay:.2s}.pick:nth-child(7){animation-delay:.24s}
.pick:nth-child(8){animation-delay:.28s}.pick:nth-child(9){animation-delay:.32s}
.pick:nth-child(10){animation-delay:.36s}.pick:nth-child(11){animation-delay:.4s}
.pick:nth-child(12){animation-delay:.44s}
.cart-item{animation:slideInRight .32s cubic-bezier(.2,.8,.25,1) both}
.list-row,.alert-row{animation:riseIn .45s cubic-bezier(.2,.8,.25,1) both}
.list-row:nth-child(2),.alert-row:nth-child(2){animation-delay:.06s}
.list-row:nth-child(3),.alert-row:nth-child(3){animation-delay:.12s}
.list-row:nth-child(4),.alert-row:nth-child(4){animation-delay:.18s}
.list-row:nth-child(5),.alert-row:nth-child(5){animation-delay:.24s}
.list-row:nth-child(6),.alert-row:nth-child(6){animation-delay:.3s}

/* Chart values fade in as bars draw upward */
.bar-val{animation:riseIn .6s ease both .35s}
.bar-day{animation:riseIn .6s ease both .2s}

@media (max-width:520px){.demo-btns{grid-template-columns:minmax(0,1fr)}}

/* Print: only the receipt comes out on paper */
@media print{
  body{background:#fff;padding:0}
  body *{visibility:hidden}
  #receiptPrint,#receiptPrint *{visibility:visible}
  #receiptPrint{position:absolute;inset:0;box-shadow:none}
}

/* ===== LIGHT FRESH THEME: cream + emerald + green (no blue, no dark) ===== */
:root{--bg:#fff8ec;--panel:#fffdf7;--panel2:#fff3df;--line:#cfe3d4;--text:#21301f;--muted:#5c6b52;--muted2:#7a866d;--green:#047857;--green2:#059669;--violet:#10b981;--blue:#059669;--amber:#047857;--red:#dc2626;--shadow:0 18px 44px rgba(6,95,70,.16)}
body{background:linear-gradient(160deg,#fff8ec,#fef3d8 55%,#eaf7ec);color:var(--text)}
.aurora span:nth-child(1){background:#bbf7d0}.aurora span:nth-child(2){background:#bbf7d0}.aurora span:nth-child(3){background:#a7f3d0}
.card{background:var(--panel);border-color:var(--line);box-shadow:0 10px 30px rgba(6,95,70,.12)}
.btn{background:linear-gradient(135deg,#047857,#059669);color:#fff;box-shadow:0 8px 22px rgba(5,150,105,.3)}
.btn.ghost{background:#fff7e8;color:var(--text);border-color:var(--line)}
.input,select.input,textarea.input{background:#fffdf7;color:var(--text);border-color:#cfe3d4}
select.input option{background:#fffdf7;color:var(--text)}
.pill.ok{background:#d1fae5;color:#065f46}.pill.low{background:#d1fae5;color:#065f46}.pill.out{background:#fee2e2;color:#991b1b}.pill.cat{background:#d1fae5;color:#065f46}
.login-wrap{background:rgba(255,253,247,.92);border-color:var(--line)}
.login-hero{background:radial-gradient(420px 300px at 15% 0%,rgba(16,185,129,.25),transparent 65%),radial-gradient(380px 320px at 100% 100%,rgba(16,185,129,.28),transparent 65%),linear-gradient(155deg,#ecfdf5,#fff7e0 60%,#d1fae5)}
.login-hero h1 em{background:linear-gradient(90deg,#047857,#059669);-webkit-background-clip:text;background-clip:text}
.logo-badge{background:linear-gradient(135deg,#059669,#059669);color:#fff}
.hero-points div{background:rgba(255,255,255,.65);border-color:var(--line)}
.login-divider span{background:#fff7e8}
.demo-box{background:linear-gradient(160deg,rgba(16,185,129,.12),rgba(16,185,129,.12));border-color:rgba(5,150,105,.5)}
.demo-btns button{background:#fffdf7;color:var(--text)}
.sidebar{background:linear-gradient(180deg,#fffdf7,#fef3d8);border-right-color:var(--line)}
.nav-btn:hover{background:#d1fae5;color:var(--text)}
.nav-btn.active{background:linear-gradient(135deg,#047857,#059669);color:#fff}
.user-chip{background:#fff7e8;border-color:var(--line)}
.avatar{color:#fff}
.date-chip{background:#fffdf7}
.bar{background:linear-gradient(180deg,#34d399,#059669)}
.bar.today{background:linear-gradient(180deg,#34d399,#059669)}
.bar-day.today{color:#047857}
.list-row,.alert-row,td{border-bottom-color:#dcefe2}
tbody tr:hover{background:#fff7e8}
.meter{background:#dcefe2}
.pick{background:#fffdf7;color:var(--text)}
.pick:hover:not(:disabled){border-color:#059669}
.pick .in-cart{background:#059669;color:#fff}
.float-tile{background:#fff;border:2px solid #dcefe2;box-shadow:0 16px 28px rgba(6,95,70,.22);overflow:hidden;padding:0}
.float-tile img,.pick-img{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit}
.pick-img{height:92px;border-radius:12px;margin-bottom:10px;animation:floatBob 3.4s ease-in-out infinite}
.ticker{background:#fffdf7;border:1px solid var(--line);box-shadow:0 8px 22px rgba(6,95,70,.12)}
.ticker-track{gap:14px}
.tick-item{display:inline-flex;align-items:center;gap:9px;background:#fff7e8;border:1px solid #cfe3d4;color:var(--text);border-radius:999px;padding:5px 14px 5px 6px;font-weight:700;font-size:.86rem;cursor:pointer;white-space:nowrap}
.tick-item:hover{border-color:#059669;transform:translateY(-1px)}
.tick-item img{width:34px;height:34px;border-radius:50%;object-fit:cover}
.tick-item b{color:#047857}.tick-out{color:#dc2626}.tick-low{color:#047857}
.offer-banner{position:relative;overflow:hidden;border-radius:22px;padding:22px 26px;margin-bottom:16px;cursor:pointer;color:#fff;background:linear-gradient(115deg,#047857,#059669 40%,#059669 85%,#10b981);background-size:200% 100%;animation:offerShift 6s ease-in-out infinite alternate;box-shadow:0 16px 36px rgba(5,150,105,.3)}
@keyframes offerShift{from{background-position:0% 50%}to{background-position:100% 50%}}
.offer-banner h3{margin:0 0 4px;font-size:clamp(1.3rem,3vw,1.9rem)}
.offer-banner p{margin:0;opacity:.95}
.offer-banner .offer-badge{position:absolute;right:22px;top:50%;transform:translateY(-50%) rotate(6deg);background:#fff;color:#047857;font-weight:900;border-radius:16px;padding:10px 16px;font-size:1.25rem;animation:floatBob 2.6s ease-in-out infinite}
@media(max-width:640px){.offer-banner .offer-badge{display:none}}
.modal{background:#fffdf7;color:var(--text)}
.bottom-nav{background:rgba(255,253,247,.95);border-color:var(--line)}
:focus-visible{outline-color:#059669}
@media (prefers-reduced-motion:reduce){.offer-banner,.pick-img,.offer-badge{animation:none}}

/* ===== READABILITY FIX: light bg + dark font, WCAG AA >=4.5:1 ===== */
:root{--text:#1a2b1a;--muted:#44543c;--muted2:#52614a;--green:#065f46;--green2:#047857;--amber:#065f46;--red:#b91c1c}
body{color:#1a2b1a}
h1,h2,h3,h4,.card h3,.modal h3{color:#1a2b1a}
/* gradient/pale heading text -> solid dark */
.stat .value,.topbar h2,.brand b,.product-card .price,.login-hero h1 em{background:none;-webkit-background-clip:border-box;background-clip:border-box;color:#14532d;animation:none}
.product-card .price{color:#065f46}
.login-hero h1{color:#1a2b1a}
.login-hero p,.hero-points div{color:#33452e}
.hero-points div{background:rgba(255,253,247,.88)}
.float-chip{background:#fffdf7;color:#1a2b1a;border:1px solid #a7c9b2}
.login-error{background:#fee2e2;color:#991b1b}
.demo-badge{color:#065f46}
.demo-btns span{color:#44543c}.demo-btns em{color:#065f46}
/* sidebar / nav */
.brand span,.nav-btn,.user-chip span{color:#44543c}
.nav-btn:hover{color:#1a2b1a}
.nav-btn.active,.bottom-nav button.active,.pay-seg button.active{background:linear-gradient(135deg,#065f46,#047857);color:#fff;animation:none}
.bottom-nav button{color:#44543c}
.avatar{background:linear-gradient(135deg,#065f46,#047857);color:#fff}
.role-chip{background:#d1fae5;color:#065f46;border-color:#047857}
.switch-user-btn{background:linear-gradient(120deg,#047857,#065f46)!important;color:#fff!important}
/* buttons */
.btn{background:linear-gradient(135deg,#065f46,#047857);color:#fff;animation:none}
.btn.ghost{background:#fff7e8;color:#1a2b1a}
.btn.danger{background:linear-gradient(135deg,#b91c1c,#991b1b);color:#fff;animation:none}
.logo-badge{background:linear-gradient(135deg,#065f46,#047857);color:#fff}
/* inputs */
.input,select.input,textarea.input{color:#1a2b1a;background:#fffdf7}
.input::placeholder{color:#52614a;opacity:1}
label.lbl{color:#33452e}
/* cards, stats, tables, charts */
.stat .label,.stat .hint,.card .card-sub,.bar-val,.bar-day,.list-row .grow span,.alert-row .grow span,th,.sku,.stock-line,.pick .s,.cart-item .grow span,.totals div,.modal .sub,.empty,.muted,.topbar p,.date-chip,.sales-table td::before{color:#44543c}
.bar-day.today{color:#065f46}
.rank{color:#065f46}
td,.list-row b,.alert-row b,.pick,.totals div b{color:#1a2b1a}
.pick .p,.totals .grand b{color:#065f46}
.pick .in-cart{background:#047857;color:#fff}
.pay-seg button{color:#44543c}
.stock-warn{background:#d1fae5;color:#065f46}
/* badges / pills */
.pill.ok{background:#d1fae5;color:#065f46}.pill.low{background:#d1fae5;color:#065f46}
.pill.out{background:#fee2e2;color:#991b1b}.pill.cat{background:#d1fae5;color:#065f46}
/* ticker */
.tick-item{color:#1a2b1a}.tick-item b{color:#065f46}
.tick-low{color:#065f46}.tick-out{color:#b91c1c}
.ticker-track span{color:#44543c}.ticker-track b{color:#065f46}
/* offer banner: dark enough for white text */
.offer-banner{background:linear-gradient(115deg,#065f46,#047857 40%,#065f46 85%,#065f46);color:#fff}
.offer-banner h3,.offer-banner p{color:#fff;opacity:1}
.offer-banner .offer-badge{background:#fff;color:#065f46}
/* toast + receipt */
.toast{background:#14532d;color:#fff;border-color:#065f46}
.receipt{color:#14201a}.receipt .r-sub,.receipt th,.receipt .thanks{color:#47564c}

/* ===== TICKER + BUTTON & CART QTY (dark readable text) ===== */
.ticker{position:relative}
.ticker:hover .ticker-track,.ticker:active .ticker-track,.ticker:focus-within .ticker-track,.ticker.paused .ticker-track{animation-play-state:paused}
.tick-item{display:inline-flex;align-items:center;gap:10px;background:#fff7e8;border:1.5px solid #cfe3d4;color:#1a2b1a;border-radius:999px;padding:6px 8px 6px 7px;font-weight:700;font-size:.92rem;white-space:nowrap;box-shadow:0 4px 14px rgba(6,95,70,.10)}
.tick-main{display:inline-flex;align-items:center;gap:10px;background:none;border:0;color:#1a2b1a;font:inherit;font-weight:700;cursor:pointer;padding:0}
.tick-main img{width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,.18)}
.tick-main b{color:#065f46}
.tick-plus{width:44px;height:44px;min-width:44px;border-radius:50%;border:0;background:linear-gradient(135deg,#065f46,#047857);color:#fff;font-size:1.7rem;font-weight:900;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(6,95,70,.35);transition:transform .13s}
.tick-plus:hover{transform:scale(1.1)} .tick-plus:active{transform:scale(.9)}
.tick-plus:disabled{background:#cfe3d4;color:#52614a;box-shadow:none;cursor:not-allowed}
.tick-badge{display:none;background:#047857;color:#fff;border-radius:999px;padding:3px 9px;font-size:.78rem;font-weight:900}
.tick-badge.show{display:inline-block;animation:tickPop .3s ease}
@keyframes tickPop{0%{transform:scale(.5)}60%{transform:scale(1.25)}100%{transform:scale(1)}}
.tick-item.added{border-color:#047857;box-shadow:0 0 0 3px rgba(4,120,87,.35)}
.qty-ctl{display:flex;align-items:center;gap:6px;background:#fff7e8;border:1.5px solid #cfe3d4;border-radius:999px;padding:4px}
.qty-ctl button{width:38px;height:38px;min-height:38px;border-radius:50%;border:0;background:#065f46;color:#fff;font-size:1.35rem;font-weight:900;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.qty-ctl button.minus{background:#fff;border:2px solid #047857;color:#065f46}
.qty-ctl button:active{transform:scale(.88)}
.qty-ctl b{min-width:28px;text-align:center;color:#1a2b1a;font-size:1rem}
.cart-item img.cart-thumb{width:48px;height:48px;border-radius:12px;object-fit:cover;border:1.5px solid #cfe3d4}
.line-total{color:#065f46;font-weight:900;min-width:74px;text-align:right}
@media (prefers-reduced-motion:reduce){.ticker-track{animation:none}.tick-badge.show{animation:none}}

/* ===== CHART FIX + GREEN-ONLY GREEN THEME ===== */
.chart{position:relative;height:230px;padding:30px 6px 0;border-bottom:2px solid #9fc7ad;
 background:repeating-linear-gradient(to top,transparent 0,transparent 44px,rgba(6,95,70,.14) 44px,rgba(6,95,70,.14) 45px)}
.bar-col{height:100%}
.bar{width:min(48px,100%);min-height:10px;flex:none;
 background:linear-gradient(180deg,#34d399 0%,#059669 55%,#065f46 100%)!important;
 border:1.5px solid #065f46;border-bottom:0;border-radius:10px 10px 0 0;
 box-shadow:0 8px 18px rgba(6,95,70,.35);transform-origin:bottom;
 animation:barGrow .9s cubic-bezier(.2,.8,.25,1) both}
.bar.today{background:linear-gradient(180deg,#6ee7b7 0%,#10b981 55%,#047857 100%)!important;
 border-color:#047857;box-shadow:0 8px 20px rgba(4,120,87,.45)}
@keyframes barGrow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.bar-val{color:#14532d!important;font-weight:900;font-size:.78rem}
.bar-day{color:#33452e!important;font-weight:800}
.bar-day.today{color:#065f46!important}
/* stock meters / rings / progress: strong green, visible track */
.meter{background:#dcefe2!important;border:1px solid #b7d8c2;height:10px}
.meter i{background:linear-gradient(90deg,#10b981,#065f46)!important;min-width:6px}
.meter i.low{background:linear-gradient(90deg,#6ee7b7,#047857)!important}
.meter i.out{background:linear-gradient(90deg,#f87171,#b91c1c)!important}
.pill.low{background:#d1fae5!important;color:#065f46!important;border:1.5px solid #047857}
.pill.cat{background:#d1fae5!important;color:#065f46!important}
.rank{background:#d1fae5!important;color:#065f46!important}
.stock-warn{background:#d1fae5!important;color:#065f46!important;border:1px solid #047857}
.offer-banner{background:linear-gradient(115deg,#065f46,#047857 45%,#059669 80%,#10b981)!important;color:#fff!important}
.offer-banner .offer-badge{background:#fff!important;color:#065f46!important}
.switch-user-btn{background:linear-gradient(120deg,#065f46,#047857)!important;color:#fff!important}
.avatar{background:linear-gradient(135deg,#065f46,#059669)!important;color:#fff!important}
.logo-badge{background:linear-gradient(135deg,#065f46,#10b981)!important;color:#fff!important}
.tick-low{color:#047857!important}
:focus-visible{outline-color:#059669!important}
@media (prefers-reduced-motion:reduce){.bar{animation:none}}
</style>
</head>
<body>
<div class="aurora" aria-hidden="true"><span></span><span></span><span></span></div>

<!-- ================= LOGIN ================= -->
<section id="loginView">
  <div class="login-wrap">
    <div class="login-hero">
      <span class="float-chip fc1" aria-hidden="true">🌾 Rice · ₹549</span>
      <span class="float-chip fc2" aria-hidden="true">🧾 Bill paid · UPI ✓</span>
      <span class="float-chip fc3" aria-hidden="true">📦 Stock updated</span>
      <div class="logo-badge">🛒</div>
      <h1>Your dukaan,<br><em>fully digital.</em></h1>
      <p>Digital Inventory &amp; Sales Management System for small businesses — stock, billing and sales reports in one place. Works completely offline.</p>
      <div class="hero-points">
        <div>📦&nbsp; Live stock with low-stock alerts</div>
        <div>🧾&nbsp; Fast billing counter with GST &amp; discount</div>
        <div>📊&nbsp; Daily, weekly &amp; monthly sales dashboard</div>
      </div>
    </div>
    <div class="login-form">
      <div class="login-options">
        <div class="login-main">
          <h2>Welcome back 👋</h2>
          <p class="sub">Login to Sharma General Store</p>
          <div class="login-error" id="loginError">❌ Wrong username or password. Try the alternate demo login beside this form.</div>
          <form id="loginForm">
            <div class="field">
              <label class="lbl" for="username">Username</label>
              <input class="input" id="username" autocomplete="username" placeholder="e.g. owner" required>
            </div>
            <div class="field">
              <label class="lbl" for="password">Password</label>
              <input class="input" id="password" type="password" autocomplete="current-password" placeholder="••••••••" required>
            </div>
            <button class="btn" type="submit" style="width:100%;padding:13px">Login to Dashboard →</button>
          </form>
        </div>
        <div class="login-divider" aria-hidden="true"><span>OR</span></div>
        <aside class="demo-box" aria-label="Alternate demo login">
          <span class="demo-badge">DEMO LOGIN</span>
          <h3>🎓 Alternate login for demo</h3>
          <p>For viva / presentation — one tap, no typing needed.</p>
          <div class="demo-btns">
            <button type="button" onclick="demoLogin('owner')" aria-label="One-tap Owner Demo login"><b>👑 Owner Demo</b><span>owner / shop123</span><em>Enter as Owner →</em></button>
            <button type="button" onclick="demoLogin('staff')" aria-label="One-tap Staff Demo login"><b>🧑‍💼 Staff Demo</b><span>staff / staff123</span><em>Enter as Staff →</em></button>
          </div>
        </aside>
      </div>
    </div>
  </div>
</section>

<!-- ================= APP ================= -->
<div id="appView">
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="logo-badge">🛒</div>
        <div><b>DukaanOS</b><span>Digital Inventory &amp;<br>Sales Management</span></div>
      </div>
      <nav id="sideNav"></nav>
      <div class="spacer"></div>
      <div class="user-chip">
        <div class="avatar" id="avatarLetter">O</div>
        <div><b id="userName">Owner</b><span id="userRole">Shop Owner</span></div>
      </div>
      <button class="btn switch-user-btn" style="width:100%;margin-bottom:9px;padding:12px" onclick="switchUser()" aria-label="Switch user — back to login to choose Owner or Staff">⇄ Switch User (Owner / Staff)</button>
      <div class="side-actions">
        <button class="btn ghost small" onclick="askReset()">↺ Reset Demo</button>
        <button class="btn ghost small" onclick="logout()">⏻ Logout</button>
      </div>
    </aside>

    <main>
      <div class="topbar">
        <div>
          <h2 id="pageTitle">Dashboard</h2>
          <p id="pageSub">Today's shop performance at a glance</p>
        </div>
        <div style="display:flex;gap:9px;align-items:center;flex-wrap:wrap">
          <span class="role-chip" id="roleChip" title="Currently logged in as">👤 Owner</span>
          <button class="btn switch-user-btn small" onclick="switchUser()" aria-label="Switch user — back to login to choose Owner or Staff">⇄ Switch User</button>
          <button class="btn ghost small" onclick="logout()">⏻ Logout</button>
          <div class="mobile-tools">
            <button class="btn ghost small" onclick="askReset()">↺ Reset</button>
          </div>
          <div class="date-chip" id="dateChip"></div>
        </div>
      </div>

      <!-- Live product ticker -->
      <div class="ticker" aria-label="Scrolling products — tap one to add it to the bill"><div class="ticker-track" id="tickerTrack"></div></div>

      <!-- Dashboard -->
      <section class="view" id="view-dashboard"><div id="dashboardBody"></div></section>

      <!-- Products -->
      <section class="view" id="view-products">
        <div class="toolbar">
          <div class="search"><input class="input" id="productSearch" placeholder="🔍 Search by name or SKU…" oninput="renderProducts()"></div>
          <select class="input" id="categoryFilter" onchange="renderProducts()" aria-label="Filter by category">
            <option value="All">All Categories</option>
          </select>
          <button class="btn" onclick="openProductModal()">＋ Add Product</button>
        </div>
        <div class="product-grid" id="productGrid"></div>
      </section>

      <!-- Stock In -->
      <section class="view" id="view-stock">
        <div class="split">
          <form class="card" id="stockForm">
            <h3>🚚 Receive Stock from Supplier</h3>
            <p class="card-sub">Quantity is added to the product's current stock.</p>
            <div class="field">
              <label class="lbl" for="stockProduct">Product</label>
              <select class="input" id="stockProduct" required></select>
            </div>
            <div class="form-grid">
              <div class="field">
                <label class="lbl" for="stockQty">Quantity received</label>
                <input class="input" id="stockQty" type="number" min="1" step="1" placeholder="e.g. 50" required>
              </div>
              <div class="field">
                <label class="lbl" for="stockSupplier">Supplier name</label>
                <input class="input" id="stockSupplier" placeholder="e.g. Gupta Traders" required>
              </div>
            </div>
            <button class="btn" type="submit" style="width:100%;padding:13px">＋ Add to Stock</button>
          </form>
          <div class="card">
            <h3>🕘 Recent Stock Entries</h3>
            <p class="card-sub">Latest supplier deliveries received in the shop.</p>
            <div id="stockEntries"></div>
          </div>
        </div>
      </section>

      <!-- Billing -->
      <section class="view" id="view-billing">
        <div class="billing-grid">
          <div class="card">
            <h3>🧾 Billing Counter</h3>
            <p class="card-sub">Tap a product to add it to the bill. Out-of-stock items can't be billed.</p>
            <input class="input" id="billSearch" placeholder="🔍 Search product to bill…" oninput="renderPickGrid()">
            <div class="pick-grid" id="pickGrid"></div>
          </div>
          <div class="card cart-panel" id="cartPanel">
            <h3>🛍️ Current Bill</h3>
            <p class="card-sub" id="cartCount">Cart is empty</p>
            <div id="cartItems"></div>
            <div class="stock-warn" id="stockWarn"></div>
            <div class="field" style="margin-top:16px">
              <label class="lbl" for="customerName">Customer name</label>
              <input class="input" id="customerName" placeholder="Walk-in Customer">
            </div>
            <div class="field">
              <label class="lbl">Payment mode</label>
              <div class="pay-seg" id="paySeg">
                <button type="button" data-pay="Cash" class="active" onclick="setPayment('Cash')">💵 Cash</button>
                <button type="button" data-pay="UPI" onclick="setPayment('UPI')">📱 UPI</button>
                <button type="button" data-pay="Card" onclick="setPayment('Card')">💳 Card</button>
              </div>
            </div>
            <div class="form-grid">
              <div class="field">
                <label class="lbl" for="discountPct">Discount %</label>
                <input class="input" id="discountPct" type="number" min="0" max="100" step="0.5" value="0" oninput="renderCart()">
              </div>
              <div class="field">
                <label class="lbl" for="gstPct">GST %</label>
                <input class="input" id="gstPct" type="number" min="0" max="28" step="0.5" value="5" oninput="renderCart()">
              </div>
            </div>
            <div class="totals" id="cartTotals"></div>
            <button class="btn" id="generateBtn" style="width:100%;padding:14px;margin-top:18px" onclick="generateBill()">🧾 Generate Bill</button>
            <button class="btn ghost" style="width:100%;margin-top:9px" onclick="clearCart()">Clear Cart</button>
          </div>
        </div>
      </section>

      <!-- Sales History -->
      <section class="view" id="view-sales">
        <div class="toolbar">
          <div class="search"><input class="input" id="salesSearch" placeholder="🔍 Search by bill number or customer…" oninput="renderSales()"></div>
          <button class="btn ghost" onclick="exportCSV()">⬇ Export CSV</button>
        </div>
        <div class="card" style="padding:8px 14px">
          <div class="table-wrap">
            <table class="sales-table">
              <thead><tr>
                <th>Bill No.</th><th>Date &amp; Time</th><th>Customer</th><th>Items</th>
                <th>Payment</th><th class="num">Total</th><th class="num">Receipt</th>
              </tr></thead>
              <tbody id="salesBody"></tbody>
            </table>
          </div>
          <div id="salesEmpty"></div>
        </div>
      </section>
    </main>
  </div>
  <nav class="bottom-nav" id="bottomNav" aria-label="Main navigation"></nav>
</div>

<!-- Product add/edit modal -->
<div class="overlay" id="productOverlay" role="dialog" aria-modal="true">
  <form class="modal" id="productForm">
    <h3 id="productModalTitle">Add Product</h3>
    <p class="sub">Fill the product details below.</p>
    <input type="hidden" id="pfId">
    <div class="field"><label class="lbl" for="pfName">Product name *</label>
      <input class="input" id="pfName" placeholder="e.g. Basmati Rice 5kg" required></div>
    <div class="form-grid">
      <div class="field"><label class="lbl" for="pfCategory">Category *</label>
        <select class="input" id="pfCategory"></select></div>
      <div class="field"><label class="lbl" for="pfSku">SKU</label>
        <input class="input" id="pfSku" placeholder="Auto-generated if empty"></div>
      <div class="field"><label class="lbl" for="pfPrice">Price (₹) *</label>
        <input class="input" id="pfPrice" type="number" min="0" step="0.01" placeholder="0" required></div>
      <div class="field"><label class="lbl" for="pfQty">Quantity in stock *</label>
        <input class="input" id="pfQty" type="number" min="0" step="1" placeholder="0" required></div>
      <div class="field full"><label class="lbl" for="pfImage">Product image URL (optional)</label>
        <input class="input" id="pfImage" placeholder="https://… (leave empty for category image)"></div>
      <div class="field full"><label class="lbl" for="pfLow">Low-stock limit (alert below this)</label>
        <input class="input" id="pfLow" type="number" min="0" step="1" value="10"></div>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn ghost" onclick="closeOverlay('productOverlay')">Cancel</button>
      <button type="submit" class="btn">Save Product</button>
    </div>
  </form>
</div>

<!-- Receipt modal -->
<div class="overlay" id="receiptOverlay" role="dialog" aria-modal="true">
  <div class="modal" style="background:transparent;border:0;box-shadow:none;padding:0;overflow:visible">
    <div class="receipt" id="receiptPrint"></div>
    <div class="modal-actions" style="flex-wrap:wrap">
      <button class="btn ghost" onclick="closeOverlay('receiptOverlay')" style="background:#fff7e8;color:#1a2b1a">Close</button>
      <button class="btn ghost" onclick="downloadReceipt()" style="background:#fff7e8;color:#1a2b1a">⬇ Download Bill</button>
      <button class="btn" onclick="window.print()">🖨️ Print Bill</button>
    </div>
  </div>
</div>

<!-- Confirm modal -->
<div class="overlay" id="confirmOverlay" role="dialog" aria-modal="true">
  <div class="modal">
    <h3 id="confirmTitle">Are you sure?</h3>
    <p class="sub" id="confirmText"></p>
    <div class="modal-actions">
      <button class="btn ghost" onclick="closeOverlay('confirmOverlay')">Cancel</button>
      <button class="btn danger" id="confirmYes">Yes, Continue</button>
    </div>
  </div>
</div>

<div id="toasts" aria-live="polite"></div>

<script>
"use strict";
/* ============================================================
   1. CONSTANTS & HELPERS
   ============================================================ */
var STORAGE_KEY = "dukaanos_offline_v1";
var CATEGORIES = ["Grocery","Stationery","Clothing","Pharmacy","Household","Electronics"];
var CAT_ICON = {Grocery:"🌾",Stationery:"✏️",Clothing:"👕",Pharmacy:"💊",Household:"🧴",Electronics:"🔌"};
var PRODUCT_IMAGES = {"GR-001": "data:image/jpeg;base64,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", "GR-002": "data:image/jpeg;base64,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", "GR-003": "data:image/jpeg;base64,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", "ST-001": "data:image/jpeg;base64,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", "ST-002": "data:image/jpeg;base64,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", "CL-001": "data:image/jpeg;base64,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", "CL-002": "data:image/jpeg;base64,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", "PH-001": "data:image/jpeg;base64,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", "PH-002": "data:image/jpeg;base64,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", "HH-001": "data:image/jpeg;base64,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", "HH-002": "data:image/jpeg;base64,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", "EL-001": "data:image/jpeg;base64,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"};
var CAT_IMAGES = {Grocery:PRODUCT_IMAGES["GR-001"],Stationery:PRODUCT_IMAGES["ST-001"],Clothing:PRODUCT_IMAGES["CL-001"],Pharmacy:PRODUCT_IMAGES["PH-001"],Household:PRODUCT_IMAGES["HH-001"],Electronics:PRODUCT_IMAGES["EL-001"]};
function productImage(p){ return (p && p.image) || PRODUCT_IMAGES[p && p.sku] || CAT_IMAGES[p && p.category] || CAT_IMAGES.Grocery; }
function productImg(p, cls){ return '<img class="'+cls+'" src="'+productImage(p)+'" alt="'+esc(p.name)+'" loading="lazy" onerror="this.onerror=null;this.src=CAT_IMAGES.Grocery">'; }
function updateTickBadges(){
  document.querySelectorAll("[data-tick-badge]").forEach(function(el){
    var q = cart[el.getAttribute("data-tick-badge")] || 0;
    el.textContent = q ? ("×"+q+" in bill") : "";
    el.classList.toggle("show", q>0);
  });
}
function tickerAdd(id){
  var p = productById(id); if(!p) return;
  if(p.qty<=0){ toast(p.name+" is out of stock","warn"); return; }
  if(!addToCart(id)) return;
  updateTickBadges();
  document.querySelectorAll('[data-tick-item="'+id+'"]').forEach(function(el){
    el.classList.add("added"); setTimeout(function(){ el.classList.remove("added"); }, 900);
  });
  toast("Added to bill: "+p.name+" ×"+cart[id]+" — open Billing to change quantity 🛒");
}
function applyOffer(){ showView("billing"); document.getElementById("discountPct").value = 10; renderCart(); toast("🎉 Festive Offer applied: 10% OFF on this bill!"); }

var USERS = {
  owner:{password:"shop123", name:"Owner", role:"Shop Owner"},
  staff:{password:"staff123", name:"Staff", role:"Billing Staff"}
};
var NAV = [
  {id:"dashboard", icon:"🏠", label:"Dashboard",  sub:"Today's shop performance at a glance"},
  {id:"products",  icon:"📦", label:"Products",   sub:"Manage items, prices and stock levels"},
  {id:"stock",     icon:"🚚", label:"Stock In",   sub:"Receive new stock from suppliers"},
  {id:"billing",   icon:"🧾", label:"Billing",    sub:"Create bills — stock deducts automatically"},
  {id:"sales",     icon:"📊", label:"Sales History", sub:"All past bills and reports"}
];

/* Indian rupee formatting, e.g. ₹1,25,000 */
function fmt(n, decimals){
  return "₹" + Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0
  });
}
function esc(s){
  return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
  });
}
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function startOfDay(d){ var x = new Date(d); x.setHours(0,0,0,0); return x; }
function daysAgo(n, hour, min){
  var d = new Date(); d.setDate(d.getDate() - n);
  d.setHours(hour || 11, min || 15, 0, 0); return d.toISOString();
}
function fmtDate(iso){
  return new Date(iso).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
}
function fmtTime(iso){
  return new Date(iso).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
}
function statusOf(p){
  if (p.qty <= 0) return {key:"out", label:"Out of Stock"};
  if (p.qty <= p.lowLimit) return {key:"low", label:"Low Stock"};
  return {key:"ok", label:"In Stock"};
}
function toast(msg, type){
  var box = document.getElementById("toasts");
  var el = document.createElement("div");
  el.className = "toast" + (type ? " " + type : "");
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(function(){ el.classList.add("out"); setTimeout(function(){ el.remove(); }, 320); }, 3400);
}

/* ============================================================
   2. SEED DATA — realistic Indian small-shop sample data.
      Sale dates are relative to today, so the dashboard and
      7-day chart always look meaningful in a demo.
   ============================================================ */
function seedData(){
  var products = [
    ["Basmati Rice 5kg","Grocery",549,42,10,"GR-001"],
    ["Iodised Salt 1kg","Grocery",28,8,15,"GR-002"],
    ["Fresh Milk 500ml","Grocery",30,0,20,"GR-003"],
    ["A4 Notebook 200 Pages","Stationery",85,64,15,"ST-001"],
    ["Gel Pen (Pack of 10)","Stationery",120,9,12,"ST-002"],
    ["Cotton T-Shirt (M)","Clothing",499,26,8,"CL-001"],
    ["Denim Jeans (32)","Clothing",1199,5,6,"CL-002"],
    ["Paracetamol 650mg Strip","Pharmacy",35,88,20,"PH-001"],
    ["Vitamin C Tablets 30s","Pharmacy",299,0,10,"PH-002"],
    ["Dishwash Gel 500ml","Household",115,34,10,"HH-001"],
    ["Floor Cleaner 1L","Household",210,7,10,"HH-002"],
    ["Wireless Mouse","Electronics",799,18,5,"EL-001"]
  ].map(function(r,i){
    return {id:"p"+(i+1), name:r[0], category:r[1], price:r[2], qty:r[3], lowLimit:r[4], sku:r[5]};
  });

  /* [daysAgo, hour, customer, payment, [[productIndex, qty],...], discount%, gst%] */
  var billSpecs = [
    [6,10,"Ramesh Gupta","Cash",[[0,1],[1,2],[9,1]],0,5],
    [6,17,"Priya Sharma","UPI",[[3,4],[4,1]],5,5],
    [5,11,"Amit Verma","UPI",[[11,1],[3,2]],0,18],
    [5,19,"Sunita Devi","Cash",[[0,2],[10,1]],0,5],
    [4,12,"Rahul Singh","Card",[[5,2],[6,1]],10,12],
    [4,18,"Kavita Joshi","UPI",[[7,3],[9,2]],0,5],
    [3,10,"Mohd. Faizan","Cash",[[3,6],[4,2]],0,5],
    [3,16,"Anjali Patel","UPI",[[0,1],[5,1],[9,1]],5,5],
    [2,11,"Vikram Yadav","UPI",[[11,2]],0,18],
    [2,18,"Neha Gupta","Cash",[[10,2],[9,2],[1,3]],0,5],
    [1,10,"Suresh Kumar","Cash",[[0,1],[7,2]],0,5],
    [1,15,"Pooja Mishra","UPI",[[5,1],[3,3]],5,12],
    [1,19,"Arjun Mehta","Card",[[6,1],[11,1]],10,12],
    [0,9,"Deepak Chauhan","UPI",[[0,1],[1,2],[9,1]],0,5],
    [0,12,"Ritu Malhotra","Cash",[[3,5],[4,1]],0,5],
    [0,16,"Karan Malhotra","UPI",[[5,2],[7,1]],5,12],
    [0,18,"Walk-in Customer","Cash",[[10,1],[9,1]],0,5]
  ];
  var sales = billSpecs.map(function(spec, i){
    var items = spec[4].map(function(pair){
      var p = products[pair[0]];
      return {productId:p.id, name:p.name, price:p.price, qty:pair[1]};
    });
    var totals = calcTotals(items, spec[5], spec[6]);
    return {
      id:uid()+i, billNo:"INV-" + (1001 + i), date:daysAgo(spec[0], spec[1], 15 + (i*7)%40),
      customer:spec[2], payment:spec[3], items:items,
      discountPct:spec[5], gstPct:spec[6],
      subtotal:totals.subtotal, discountAmt:totals.discountAmt,
      gstAmt:totals.gstAmt, total:totals.total
    };
  });

  var stockEntries = [
    {id:uid()+"s1", productId:"p1", productName:"Basmati Rice 5kg", qty:50, supplier:"Gupta Traders", date:daysAgo(4,9,30)},
    {id:uid()+"s2", productId:"p4", productName:"A4 Notebook 200 Pages", qty:100, supplier:"Sharma Stationers", date:daysAgo(3,12,10)},
    {id:uid()+"s3", productId:"p12", productName:"Wireless Mouse", qty:20, supplier:"TechWorld Distributors", date:daysAgo(2,14,45)},
    {id:uid()+"s4", productId:"p8", productName:"Paracetamol 650mg Strip", qty:120, supplier:"MedPlus Wholesale", date:daysAgo(1,10,5)}
  ];
  return {products:products, sales:sales, stockEntries:stockEntries, nextBill:1001 + sales.length};
}

/* Bill maths: subtotal -> discount -> GST on discounted amount -> total */
function calcTotals(items, discountPct, gstPct){
  var subtotal = items.reduce(function(s,i){ return s + i.price * i.qty; }, 0);
  var discountAmt = subtotal * (discountPct || 0) / 100;
  var taxable = subtotal - discountAmt;
  var gstAmt = taxable * (gstPct || 0) / 100;
  return {subtotal:subtotal, discountAmt:discountAmt, gstAmt:gstAmt, total:taxable + gstAmt};
}

/* ============================================================
   3. STATE + localStorage PERSISTENCE
   ============================================================ */
var state = loadState();
var currentUser = null;
var currentView = "dashboard";
var cart = {};               /* productId -> quantity */
var paymentMode = "Cash";
var confirmCallback = null;

function loadState(){
  try{
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw){
      var parsed = JSON.parse(raw);
      if (parsed && parsed.products && parsed.sales) return parsed;
    }
  }catch(e){ /* corrupted storage -> reseed below */ }
  var fresh = seedData();
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh)); }catch(e){}
  return fresh;
}
function saveState(){
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){}
}
function productById(id){
  return state.products.find(function(p){ return p.id === id; });
}

/* ============================================================
   4. LOGIN / LOGOUT
   ============================================================ */
function demoLogin(u){
  if (!USERS[u]) return;
  document.getElementById("username").value = u;
  document.getElementById("password").value = USERS[u].password;
  document.getElementById("loginError").style.display = "none";
  currentUser = {username:u, name:USERS[u].name, role:USERS[u].role};
  enterApp();
  toast("Demo login: welcome, " + currentUser.name + "! 👋 Shop is open.");
}
document.getElementById("loginForm").addEventListener("submit", function(e){
  e.preventDefault();
  var u = document.getElementById("username").value.trim().toLowerCase();
  var p = document.getElementById("password").value;
  if (USERS[u] && USERS[u].password === p){
    currentUser = {username:u, name:USERS[u].name, role:USERS[u].role};
    enterApp();
    toast("Welcome, " + currentUser.name + "! 👋 Shop is open.");
  } else {
    var err = document.getElementById("loginError");
    err.style.display = "block";
    err.classList.remove("shake"); void err.offsetWidth; err.classList.add("shake");
  }
});
function enterApp(){
  document.getElementById("loginView").style.display = "none";
  document.getElementById("appView").style.display = "block";
  document.getElementById("userName").textContent = currentUser.name;
  document.getElementById("userRole").textContent = currentUser.role;
  document.getElementById("avatarLetter").textContent = currentUser.name.charAt(0);
  var rc=document.getElementById("roleChip");
  if(rc) rc.textContent = (currentUser.username==="owner" ? "👑 Owner" : "🧑‍💼 Staff") + " · " + currentUser.role;
  document.getElementById("dateChip").textContent =
    "📅 " + new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  buildNav(); buildCategoryOptions();
  showView("dashboard");
}
function logout(){
  saveState(); /* keep all shop data in localStorage — switching/logging out never wipes it */
  currentUser = null; cart = {};
  document.getElementById("appView").style.display = "none";
  document.getElementById("loginView").style.display = "grid";
  document.getElementById("password").value = "";
  toast("Logged out. Your shop data is saved. See you soon! 👋");
}
function switchUser(){
  /* Back to login so another manager/owner/staff can check in.
     Data is saved first and localStorage is NOT cleared. */
  saveState();
  currentUser = null; cart = {};
  document.getElementById("appView").style.display = "none";
  document.getElementById("loginView").style.display = "grid";
  document.getElementById("password").value = "";
  document.getElementById("loginError").style.display = "none";
  toast("Switch user: choose Owner Demo or Staff Demo, or login normally. Data saved ⇄");
  window.scrollTo(0,0);
}
function askReset(){
  askConfirm("Reset demo data?",
    "All products, bills and stock entries will be replaced with the original sample shop data.",
    function(){
      state = seedData(); saveState(); cart = {};
      buildCategoryOptions(); showView(currentView);
      toast("Demo data reset to sample shop data ↺");
    });
}

/* ============================================================
   5. NAVIGATION
   ============================================================ */
function buildNav(){
  document.getElementById("sideNav").innerHTML = NAV.map(function(n){
    return '<button class="nav-btn" data-nav="'+n.id+'" onclick="showView(\\''+n.id+'\\')">' +
           '<span class="ic">'+n.icon+'</span>'+n.label+'</button>';
  }).join("");
  document.getElementById("bottomNav").innerHTML = NAV.map(function(n){
    return '<button data-nav="'+n.id+'" onclick="showView(\\''+n.id+'\\')">' +
           '<span class="ic">'+n.icon+'</span>'+n.label.replace(" History","")+'</button>';
  }).join("");
}
/* Scrolling ticker of live products, prices and stock status.
   Content is duplicated once so the marquee loops seamlessly. */
function renderTicker(){
  var items = state.products.map(function(p){
    var st = statusOf(p);
    var stock = st.key === "out" ? '<span class="tick-out">OUT OF STOCK</span>'
      : st.key === "low" ? '<span class="tick-low">only '+p.qty+' left</span>'
      : p.qty + " in stock";
    var inCart = cart[p.id] || 0;
    return '<span class="tick-item" data-tick-item="'+p.id+'">' +
      '<button type="button" class="tick-main" title="Tap image or name to add to bill" aria-label="Add '+esc(p.name)+' to bill" onclick="tickerAdd(\\''+p.id+'\\')">' + productImg(p,"") + esc(p.name) + ' · <b>' + fmt(p.price) + '</b> · ' + stock + '</button>' +
      '<span class="tick-badge'+(inCart?' show':'')+'" data-tick-badge="'+p.id+'">'+(inCart?('×'+inCart+' in bill'):'')+'</span>' +
      '<button type="button" class="tick-plus" title="Add one '+esc(p.name)+' to bill" aria-label="Add one '+esc(p.name)+' to bill" '+(p.qty<=0?'disabled':'')+' onclick="tickerAdd(\\''+p.id+'\\')">+</button></span>';
  }).join("");
  document.getElementById("tickerTrack").innerHTML = items + items;
  var tickerEl = document.querySelector(".ticker");
  if (tickerEl && !tickerEl.dataset.tickerTouchPause){
    tickerEl.dataset.tickerTouchPause = "1";
    tickerEl.addEventListener("touchstart", function(){ tickerEl.classList.add("paused"); }, {passive:true});
    tickerEl.addEventListener("touchend", function(){ setTimeout(function(){ tickerEl.classList.remove("paused"); }, 2500); }, {passive:true});
  }
}
function showView(id){
  currentView = id;
  renderTicker();
  NAV.forEach(function(n){
    document.getElementById("view-"+n.id).classList.toggle("active", n.id === id);
  });
  document.querySelectorAll("[data-nav]").forEach(function(b){
    b.classList.toggle("active", b.getAttribute("data-nav") === id);
  });
  var nav = NAV.find(function(n){ return n.id === id; });
  document.getElementById("pageTitle").textContent = nav.label;
  document.getElementById("pageSub").textContent = nav.sub;
  if (id === "dashboard") renderDashboard();
  if (id === "products") renderProducts();
  if (id === "stock") renderStock();
  if (id === "billing"){ renderPickGrid(); renderCart(); }
  if (id === "sales") renderSales();
  window.scrollTo({top:0, behavior:"smooth"});
}

/* ============================================================
   6. DASHBOARD
   ============================================================ */
function salesBetween(from, to){
  return state.sales.filter(function(s){
    var d = new Date(s.date); return d >= from && d < to;
  });
}
function sumSales(list){ return list.reduce(function(s,x){ return s + x.total; }, 0); }

function renderDashboard(){
  var today = startOfDay(new Date());
  var tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate()+1);
  var weekFrom = new Date(today); weekFrom.setDate(weekFrom.getDate()-6);
  var monthFrom = new Date(today.getFullYear(), today.getMonth(), 1);

  var todaySales = salesBetween(today, tomorrow);
  var weekSales  = salesBetween(weekFrom, tomorrow);
  var monthSales = salesBetween(monthFrom, tomorrow);
  var lowStock = state.products.filter(function(p){ return p.qty <= p.lowLimit; })
                              .sort(function(a,b){ return a.qty - b.qty; });
  var inventoryValue = state.products.reduce(function(s,p){ return s + p.price*p.qty; }, 0);

  /* Last 7 days chart data */
  var days = [];
  for (var i = 6; i >= 0; i--){
    var d = new Date(today); d.setDate(d.getDate()-i);
    var next = new Date(d); next.setDate(next.getDate()+1);
    days.push({
      label: i === 0 ? "Today" : d.toLocaleDateString("en-IN",{weekday:"short"}),
      total: sumSales(salesBetween(d, next)), isToday: i === 0
    });
  }
  var maxDay = Math.max.apply(null, days.map(function(d){ return d.total; }).concat([1]));

  /* Top sellers by quantity */
  var soldMap = {};
  state.sales.forEach(function(s){ s.items.forEach(function(it){
    if (!soldMap[it.name]) soldMap[it.name] = {name:it.name, qty:0, revenue:0};
    soldMap[it.name].qty += it.qty;
    soldMap[it.name].revenue += it.qty * it.price;
  });});
  var topSellers = Object.values(soldMap).sort(function(a,b){ return b.qty-a.qty; }).slice(0,5);
  var recent = state.sales.slice().sort(function(a,b){ return new Date(b.date)-new Date(a.date); }).slice(0,5);

  document.getElementById("dashboardBody").innerHTML =
    '<div class="offer-banner" role="button" tabindex="0" onclick="applyOffer()" title="Tap to start billing with 10% OFF"><h3>🎉 Festive Offer — 10% OFF</h3><p>Tap this banner to open billing with 10% discount applied automatically.</p><span class="offer-badge">10% OFF</span></div>' +
    '<div class="stat-grid">' +
      statCard("💰","Today's Sales", sumSales(todaySales), todaySales.length+" bill(s) today", "rgba(34,229,154,.35)") +
      statCard("📅","This Week (7 days)", sumSales(weekSales), weekSales.length+" bills this week", "rgba(52,211,153,.35)") +
      statCard("🗓️","This Month", sumSales(monthSales), monthSales.length+" bills this month", "rgba(16,185,129,.4)") +
      statCard("⚠️","Low / Out of Stock", lowStock.length, "Inventory value "+fmt(inventoryValue), "rgba(52,211,153,.35)", true) +
    '</div>' +
    '<div class="dash-grid">' +
      '<div class="card"><h3>📈 Sales — Last 7 Days</h3><p class="card-sub">Daily revenue trend of your shop</p>' +
        '<div class="chart">' + days.map(function(d){
          var h = Math.max(4, Math.round(d.total / maxDay * 100));
          return '<div class="bar-col"><span class="bar-val">'+fmt(d.total)+'</span>' +
                 '<div class="bar'+(d.isToday?" today":"")+'" data-h="'+h+'" style="height:'+Math.max(12,Math.round(h*1.55))+'px" title="'+d.label+': '+fmt(d.total)+'"></div>' +
                 '<span class="bar-day'+(d.isToday?" today":"")+'">'+d.label+'</span></div>';
        }).join("") + '</div></div>' +
      '<div class="card"><h3>🏆 Top Sellers</h3><p class="card-sub">Most sold products (all time)</p>' +
        (topSellers.length ? topSellers.map(function(t,i){
          return '<div class="list-row"><div class="rank">'+(i+1)+'</div>' +
                 '<div class="grow"><b>'+esc(t.name)+'</b><span>'+t.qty+' sold</span></div>' +
                 '<b>'+fmt(t.revenue)+'</b></div>';
        }).join("") : '<div class="empty"><span class="big">🏆</span>No sales yet</div>') +
      '</div>' +
    '</div>' +
    '<div class="dash-grid">' +
      '<div class="card"><h3>🚨 Low-Stock Alerts</h3><p class="card-sub">Restock these before they run out</p>' +
        (lowStock.length ? lowStock.map(function(p){
          var st = statusOf(p);
          return '<div class="alert-row"><div class="grow"><b>'+esc(p.name)+'</b>' +
                 '<span>Only '+p.qty+' left · limit '+p.lowLimit+'</span></div>' +
                 '<span class="pill '+st.key+'">'+st.label+'</span>' +
                 '<button class="btn small" onclick="restock(\\''+p.id+'\\')">Restock</button></div>';
        }).join("") : '<div class="empty"><span class="big">✅</span>All products are well stocked</div>') +
      '</div>' +
      '<div class="card"><h3>🧾 Recent Bills</h3><p class="card-sub">Latest transactions at the counter</p>' +
        (recent.length ? recent.map(function(s){
          return '<div class="list-row"><div class="grow"><b>'+esc(s.billNo)+' · '+esc(s.customer)+'</b>' +
                 '<span>'+fmtDate(s.date)+', '+fmtTime(s.date)+' · '+esc(s.payment)+'</span></div>' +
                 '<b>'+fmt(s.total)+'</b></div>';
        }).join("") : '<div class="empty"><span class="big">🧾</span>No bills yet</div>') +
      '</div>' +
    '</div>';

  /* Animate counters + chart bars */
  document.querySelectorAll("[data-count]").forEach(function(el){
    animateCount(el, parseFloat(el.getAttribute("data-count")), el.hasAttribute("data-plain"));
  });
  requestAnimationFrame(function(){
    setTimeout(function(){
      document.querySelectorAll(".bar").forEach(function(b){
        b.style.height = Math.max(12, Math.round(parseFloat(b.getAttribute("data-h"))*1.55)) + "px";
      });
    }, 60);
  });
}
function statCard(icon, label, value, hint, glow, plain){
  return '<div class="card stat" style="--glow:'+glow+'"><div class="ic">'+icon+'</div>' +
         '<div class="label">'+label+'</div>' +
         '<div class="value" data-count="'+value+'"'+(plain?' data-plain="1"':'')+'>'+(plain?value:fmt(value))+'</div>' +
         '<div class="hint">'+hint+'</div></div>';
}
function animateCount(el, target, plain){
  var start = null, dur = 850;
  function step(ts){
    if (!start) start = ts;
    var t = Math.min(1, (ts - start) / dur);
    var eased = 1 - Math.pow(1 - t, 3);
    var val = target * eased;
    el.textContent = plain ? Math.round(val) : fmt(val);
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
function restock(productId){
  showView("stock");
  document.getElementById("stockProduct").value = productId;
  setTimeout(function(){ document.getElementById("stockQty").focus(); }, 250);
  var p = productById(productId);
  if (p) toast("Restocking: " + p.name + " (currently " + p.qty + " in stock)");
}

/* ============================================================
   7. PRODUCTS — add / edit / delete / search / filter
   ============================================================ */
function buildCategoryOptions(){
  var filter = document.getElementById("categoryFilter");
  var current = filter.value || "All";
  filter.innerHTML = '<option value="All">All Categories</option>' +
    CATEGORIES.map(function(c){ return '<option value="'+c+'">'+CAT_ICON[c]+" "+c+'</option>'; }).join("");
  filter.value = CATEGORIES.indexOf(current) >= 0 ? current : "All";
  document.getElementById("pfCategory").innerHTML =
    CATEGORIES.map(function(c){ return '<option value="'+c+'">'+CAT_ICON[c]+" "+c+'</option>'; }).join("");
}
function renderProducts(){
  var q = document.getElementById("productSearch").value.trim().toLowerCase();
  var cat = document.getElementById("categoryFilter").value;
  var list = state.products.filter(function(p){
    var matchesQ = !q || p.name.toLowerCase().indexOf(q) >= 0 || p.sku.toLowerCase().indexOf(q) >= 0;
    return matchesQ && (cat === "All" || p.category === cat);
  });
  var grid = document.getElementById("productGrid");
  if (!list.length){
    grid.innerHTML = '<div class="card empty" style="grid-column:1/-1"><span class="big">🔍</span>' +
      'No products found. Try another search or add a new product.</div>';
    return;
  }
  grid.innerHTML = list.map(function(p, i){
    var st = statusOf(p);
    var pct = p.lowLimit > 0 ? Math.min(100, Math.round(p.qty / (p.lowLimit*3) * 100)) : (p.qty>0?100:0);
    return '<article class="card product-card fade-up" style="animation-delay:'+(i*45)+'ms">' +
      '<div class="top"><div class="float-tile">'+productImg(p,"")+'</div>' +
      '<div class="pname"><h4>'+esc(p.name)+'</h4>' +
      '<span class="sku">SKU: '+esc(p.sku)+'</span></div>' +
      '<span class="pill '+st.key+'">'+st.label+'</span></div>' +
      '<span class="pill cat">'+esc(p.category)+'</span>' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:14px">' +
        '<span class="price">'+fmt(p.price)+'</span><span class="muted small">per unit</span></div>' +
      '<div class="stock-line"><span>Stock: <b style="color:var(--text)">'+p.qty+' units</b></span>' +
        '<span>Alert below '+p.lowLimit+'</span></div>' +
      '<div class="meter"><i class="'+(st.key==="ok"?"":st.key)+'" style="width:'+pct+'%"></i></div>' +
      '<div class="card-actions">' +
        '<button class="btn ghost small" onclick="openProductModal(\\''+p.id+'\\')">✏️ Edit</button>' +
        '<button class="btn ghost small" onclick="restock(\\''+p.id+'\\')">🚚 Stock In</button>' +
        '<button class="btn danger small" onclick="askDeleteProduct(\\''+p.id+'\\')">🗑️</button>' +
      '</div></article>';
  }).join("");
}
function openProductModal(id){
  var p = id ? productById(id) : null;
  document.getElementById("productModalTitle").textContent = p ? "✏️ Edit Product" : "＋ Add New Product";
  document.getElementById("pfId").value = p ? p.id : "";
  document.getElementById("pfName").value = p ? p.name : "";
  document.getElementById("pfCategory").value = p ? p.category : "Grocery";
  document.getElementById("pfSku").value = p ? p.sku : "";
  document.getElementById("pfPrice").value = p ? p.price : "";
  document.getElementById("pfQty").value = p ? p.qty : "";
  document.getElementById("pfLow").value = p ? p.lowLimit : 10;
  document.getElementById("pfImage").value = p && p.image ? p.image : "";
  openOverlay("productOverlay");
  setTimeout(function(){ document.getElementById("pfName").focus(); }, 120);
}
document.getElementById("productForm").addEventListener("submit", function(e){
  e.preventDefault();
  var id = document.getElementById("pfId").value;
  var name = document.getElementById("pfName").value.trim();
  var category = document.getElementById("pfCategory").value;
  var sku = document.getElementById("pfSku").value.trim();
  var price = parseFloat(document.getElementById("pfPrice").value);
  var qty = parseInt(document.getElementById("pfQty").value, 10);
  var low = parseInt(document.getElementById("pfLow").value, 10);
  var image = document.getElementById("pfImage").value.trim();
  if (!name || isNaN(price) || price < 0 || isNaN(qty) || qty < 0){
    toast("Please fill name, a valid price and quantity.", "error"); return;
  }
  if (!sku) sku = category.slice(0,2).toUpperCase() + "-" + String(state.products.length+1).padStart(3,"0");
  if (id){
    var p = productById(id);
    Object.assign(p, {name:name, category:category, sku:sku, price:price, qty:qty, lowLimit:isNaN(low)?10:low, image:image});
    toast("Product updated: " + name + " ✅");
  } else {
    state.products.push({id:uid(), name:name, category:category, sku:sku,
      price:price, qty:qty, lowLimit:isNaN(low)?10:low, image:image});
    toast("Product added: " + name + " 🎉");
  }
  saveState(); renderTicker(); closeOverlay("productOverlay"); renderProducts();
});
function askDeleteProduct(id){
  var p = productById(id); if (!p) return;
  askConfirm("Delete this product?",
    '"' + p.name + '" will be removed from inventory. Past bills will not change.',
    function(){
      state.products = state.products.filter(function(x){ return x.id !== id; });
      delete cart[id];
      saveState(); renderTicker(); renderProducts();
      toast("Deleted: " + p.name, "warn");
    });
}

/* ============================================================
   8. STOCK IN — supplier deliveries
   ============================================================ */
function renderStock(){
  var sel = document.getElementById("stockProduct");
  var keep = sel.value;
  sel.innerHTML = state.products.map(function(p){
    return '<option value="'+p.id+'">'+esc(p.name)+" — "+p.qty+" in stock</option>";
  }).join("");
  if (keep && productById(keep)) sel.value = keep;

  var entries = state.stockEntries.slice()
    .sort(function(a,b){ return new Date(b.date)-new Date(a.date); }).slice(0,10);
  document.getElementById("stockEntries").innerHTML = entries.length ? entries.map(function(en){
    return '<div class="list-row"><div class="rank" style="background:rgba(34,229,154,.14);color:var(--green)">＋</div>' +
      '<div class="grow"><b>'+esc(en.productName)+'</b>' +
      '<span>from '+esc(en.supplier)+' · '+fmtDate(en.date)+', '+fmtTime(en.date)+'</span></div>' +
      '<b style="color:var(--green)">+'+en.qty+'</b></div>';
  }).join("") : '<div class="empty"><span class="big">🚚</span>No stock entries yet</div>';
}
document.getElementById("stockForm").addEventListener("submit", function(e){
  e.preventDefault();
  var p = productById(document.getElementById("stockProduct").value);
  var qty = parseInt(document.getElementById("stockQty").value, 10);
  var supplier = document.getElementById("stockSupplier").value.trim();
  if (!p || isNaN(qty) || qty <= 0 || !supplier){
    toast("Select a product, quantity and supplier name.", "error"); return;
  }
  p.qty += qty;
  state.stockEntries.push({id:uid(), productId:p.id, productName:p.name,
    qty:qty, supplier:supplier, date:new Date().toISOString()});
  saveState(); renderTicker();
  document.getElementById("stockQty").value = "";
  renderStock();
  toast("Stock added: +" + qty + " × " + p.name + " (now " + p.qty + ") 🚚");
});

/* ============================================================
   9. BILLING COUNTER
   ============================================================ */
function renderPickGrid(){
  var q = document.getElementById("billSearch").value.trim().toLowerCase();
  var list = state.products.filter(function(p){
    return !q || p.name.toLowerCase().indexOf(q) >= 0 || p.sku.toLowerCase().indexOf(q) >= 0;
  });
  document.getElementById("pickGrid").innerHTML = list.length ? list.map(function(p){
    var inCart = cart[p.id] || 0;
    var st = statusOf(p);
    return '<button type="button" class="pick" '+(p.qty<=0?"disabled":"")+
      ' onclick="addToCart(\\''+p.id+'\\')">' +
      (inCart ? '<span class="in-cart">×'+inCart+' in bill</span>' : '') +
      productImg(p,"pick-img") + '<b>'+esc(p.name)+'</b>' +
      '<span class="p">'+fmt(p.price)+'</span>' +
      '<span class="s">'+(p.qty<=0 ? "❌ Out of stock" : p.qty+" in stock"+(st.key==="low"?" · ⚠️ low":""))+'</span>' +
      '</button>';
  }).join("") : '<div class="empty" style="grid-column:1/-1"><span class="big">🔍</span>No product matches your search</div>';
}
function warnStock(p){
  var warn = document.getElementById("stockWarn");
  warn.textContent = "⚠️ Only " + p.qty + " × " + p.name + " in stock — you can't bill more than that.";
  warn.style.display = "block";
  var panel = document.getElementById("cartPanel");
  panel.classList.remove("shake"); void panel.offsetWidth; panel.classList.add("shake");
  toast("Not enough stock for " + p.name + " (only " + p.qty + " left)", "warn");
  clearTimeout(warnStock._t);
  warnStock._t = setTimeout(function(){ warn.style.display = "none"; }, 4200);
}
function addToCart(id){
  var p = productById(id); if (!p) return;
  var current = cart[id] || 0;
  if (current + 1 > p.qty){ warnStock(p); return false; }
  cart[id] = current + 1;
  renderPickGrid(); renderCart();
  return true;
}
function changeQty(id, delta){
  var p = productById(id); if (!p) return;
  var next = (cart[id] || 0) + delta;
  if (next > p.qty){ warnStock(p); return false; }
  if (next <= 0) delete cart[id]; else cart[id] = next;
  renderPickGrid(); renderCart();
  return true;
}
function removeFromCart(id){ delete cart[id]; renderPickGrid(); renderCart(); }
function clearCart(){
  cart = {};
  document.getElementById("customerName").value = "";
  renderPickGrid(); renderCart();
  toast("Cart cleared");
}
function setPayment(mode){
  paymentMode = mode;
  document.querySelectorAll("#paySeg button").forEach(function(b){
    b.classList.toggle("active", b.getAttribute("data-pay") === mode);
  });
}
function cartItems(){
  return Object.keys(cart).map(function(id){
    var p = productById(id);
    return p ? {productId:id, name:p.name, price:p.price, qty:cart[id]} : null;
  }).filter(Boolean);
}
function renderCart(){
  if (typeof updateTickBadges === 'function') updateTickBadges();
  var items = cartItems();
  var totalQty = items.reduce(function(s,i){ return s+i.qty; }, 0);
  document.getElementById("cartCount").textContent = items.length
    ? items.length + " product(s) · " + totalQty + " item(s) in this bill"
    : "Cart is empty — tap products on the left to add them";
  document.getElementById("cartItems").innerHTML = items.length ? items.map(function(it){
    var prod = productById(it.productId);
    return '<div class="cart-item">' + (prod ? productImg(prod,"cart-thumb") : '') + '<div class="grow"><b>'+esc(it.name)+'</b>' +
      '<span>'+fmt(it.price)+' each</span></div>' +
      '<div class="qty-ctl"><button type="button" aria-label="Decrease quantity, removes at zero" class="minus" onclick="changeQty(\\''+it.productId+'\\',-1)">−</button>' +
      '<b>'+it.qty+'</b>' +
      '<button type="button" aria-label="Increase quantity" class="plus" onclick="changeQty(\\''+it.productId+'\\',1)">+</button></div>' +
      '<span class="line-total">'+fmt(it.price*it.qty)+'</span>' +
      '<button type="button" class="btn ghost small" aria-label="Remove" onclick="removeFromCart(\\''+it.productId+'\\')">✕</button></div>';
  }).join("") : '<div class="empty" style="padding:26px 10px"><span class="big">🛍️</span>No items yet</div>';

  var discountPct = Math.min(100, Math.max(0, parseFloat(document.getElementById("discountPct").value) || 0));
  var gstPct = Math.min(28, Math.max(0, parseFloat(document.getElementById("gstPct").value) || 0));
  var t = calcTotals(items, discountPct, gstPct);
  document.getElementById("cartTotals").innerHTML =
    '<div><span>Subtotal</span><b>'+fmt(t.subtotal, true)+'</b></div>' +
    '<div><span>Discount ('+discountPct+'%)</span><b style="color:var(--green)">− '+fmt(t.discountAmt, true)+'</b></div>' +
    '<div><span>GST ('+gstPct+'%)</span><b>+ '+fmt(t.gstAmt, true)+'</b></div>' +
    '<div class="grand"><span>Total Payable</span><b>'+fmt(t.total, true)+'</b></div>';
  document.getElementById("generateBtn").disabled = !items.length;
}
function generateBill(){
  var items = cartItems();
  if (!items.length){ toast("Add at least one product to the bill.", "warn"); return; }
  /* Final stock safety check before billing */
  for (var i = 0; i < items.length; i++){
    var p = productById(items[i].productId);
    if (!p || items[i].qty > p.qty){ if (p) warnStock(p); return; }
  }
  var discountPct = Math.min(100, Math.max(0, parseFloat(document.getElementById("discountPct").value) || 0));
  var gstPct = Math.min(28, Math.max(0, parseFloat(document.getElementById("gstPct").value) || 0));
  var t = calcTotals(items, discountPct, gstPct);
  var sale = {
    id: uid(),
    billNo: "INV-" + (state.nextBill++),
    date: new Date().toISOString(),
    customer: document.getElementById("customerName").value.trim() || "Walk-in Customer",
    payment: paymentMode,
    items: items,
    discountPct: discountPct, gstPct: gstPct,
    subtotal: t.subtotal, discountAmt: t.discountAmt, gstAmt: t.gstAmt, total: t.total
  };
  /* Auto-deduct stock after billing */
  items.forEach(function(it){ productById(it.productId).qty -= it.qty; });
  state.sales.push(sale);
  saveState(); renderTicker();
  cart = {};
  document.getElementById("customerName").value = "";
  renderPickGrid(); renderCart();
  showReceipt(sale);
  toast("Bill " + sale.billNo + " generated · " + fmt(sale.total) + " 🎉");
}

/* ============================================================
   10. RECEIPT
   ============================================================ */
var currentReceipt = null;
function showReceipt(sale){
  currentReceipt = sale;
  document.getElementById("receiptPrint").innerHTML =
    '<h4>🛒 Sharma General Store</h4>' +
    '<p class="r-sub">Digital Inventory &amp; Sales Management System<br>GSTIN: 09ABCDE1234F1Z5 · Ph: 98765 43210</p>' +
    '<div class="r-meta"><span>Bill: <b>'+esc(sale.billNo)+'</b><br>Customer: '+esc(sale.customer)+'</span>' +
    '<span style="text-align:right">'+fmtDate(sale.date)+'<br>'+fmtTime(sale.date)+'<br>Paid via '+esc(sale.payment)+'</span></div>' +
    '<table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>' +
    sale.items.map(function(it){
      return '<tr><td>'+esc(it.name)+'</td><td class="num">'+it.qty+'</td>' +
             '<td class="num">'+fmt(it.price, true)+'</td><td class="num">'+fmt(it.price*it.qty, true)+'</td></tr>';
    }).join("") +
    '</tbody></table>' +
    '<div class="r-totals">' +
      '<div><span>Subtotal</span><span>'+fmt(sale.subtotal, true)+'</span></div>' +
      '<div><span>Discount ('+sale.discountPct+'%)</span><span>− '+fmt(sale.discountAmt, true)+'</span></div>' +
      '<div><span>GST ('+sale.gstPct+'%)</span><span>+ '+fmt(sale.gstAmt, true)+'</span></div>' +
      '<div class="grand"><span>Total Payable</span><span>'+fmt(sale.total, true)+'</span></div>' +
    '</div>' +
    '<p class="thanks">🙏 Thank you for shopping with us!<br>Please visit again.</p>';
  openOverlay("receiptOverlay");
}
/* Download the bill as a text file (works everywhere, even offline) */
function downloadReceipt(){
  var s = currentReceipt; if (!s) return;
  var lines = [
    "Sharma General Store",
    "Digital Inventory & Sales Management System",
    "------------------------------------------",
    "Bill: " + s.billNo + "   " + fmtDate(s.date) + ", " + fmtTime(s.date),
    "Customer: " + s.customer + "   Paid via: " + s.payment,
    "------------------------------------------"
  ];
  s.items.forEach(function(it){
    lines.push(it.name + "  x" + it.qty + "  @ " + fmt(it.price, true) + "  =  " + fmt(it.price*it.qty, true));
  });
  lines.push("------------------------------------------");
  lines.push("Subtotal:        " + fmt(s.subtotal, true));
  lines.push("Discount (" + s.discountPct + "%):  - " + fmt(s.discountAmt, true));
  lines.push("GST (" + s.gstPct + "%):       + " + fmt(s.gstAmt, true));
  lines.push("TOTAL PAYABLE:   " + fmt(s.total, true));
  lines.push("------------------------------------------");
  lines.push("Thank you for shopping with us! Please visit again.");
  var blob = new Blob(["\\ufeff" + lines.join("\\n")], {type:"text/plain;charset=utf-8"});
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "bill-" + s.billNo + ".txt";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 800);
  toast("Bill " + s.billNo + " downloaded ⬇");
}
function viewReceipt(saleId){
  var sale = state.sales.find(function(s){ return s.id === saleId; });
  if (sale) showReceipt(sale);
}

/* ============================================================
   11. SALES HISTORY + CSV EXPORT
   ============================================================ */
function filteredSales(){
  var q = document.getElementById("salesSearch").value.trim().toLowerCase();
  return state.sales.slice()
    .sort(function(a,b){ return new Date(b.date)-new Date(a.date); })
    .filter(function(s){
      return !q || s.billNo.toLowerCase().indexOf(q) >= 0 ||
             s.customer.toLowerCase().indexOf(q) >= 0;
    });
}
function renderSales(){
  var list = filteredSales();
  document.getElementById("salesBody").innerHTML = list.map(function(s){
    var itemCount = s.items.reduce(function(n,i){ return n+i.qty; }, 0);
    return '<tr>' +
      '<td data-label="Bill No."><b>'+esc(s.billNo)+'</b></td>' +
      '<td data-label="Date">'+fmtDate(s.date)+'<br><span class="muted small">'+fmtTime(s.date)+'</span></td>' +
      '<td data-label="Customer">'+esc(s.customer)+'</td>' +
      '<td data-label="Items">'+itemCount+' item(s)<br><span class="muted small">'+
        esc(s.items.map(function(i){ return i.name; }).join(", ")).slice(0,60)+'</span></td>' +
      '<td data-label="Payment"><span class="pill cat">'+esc(s.payment)+'</span></td>' +
      '<td data-label="Total" class="num"><b>'+fmt(s.total)+'</b></td>' +
      '<td data-label="Receipt" class="num"><button class="btn ghost small" onclick="viewReceipt(\\''+s.id+'\\')">🧾 View</button></td>' +
    '</tr>';
  }).join("");
  document.getElementById("salesEmpty").innerHTML = list.length ? "" :
    '<div class="empty"><span class="big">🔍</span>No bills match your search.</div>';
}
function exportCSV(){
  var list = filteredSales();
  if (!list.length){ toast("No sales to export.", "warn"); return; }
  function cell(v){ return '"' + String(v).replace(/"/g,'""') + '"'; }
  var rows = [["Bill No","Date","Time","Customer","Items","Payment","Subtotal (Rs)","Discount %","GST %","Total (Rs)"]];
  list.forEach(function(s){
    rows.push([s.billNo, fmtDate(s.date), fmtTime(s.date), s.customer,
      s.items.map(function(i){ return i.name+" x"+i.qty; }).join("; "),
      s.payment, s.subtotal.toFixed(2), s.discountPct, s.gstPct, s.total.toFixed(2)]);
  });
  var csv = rows.map(function(r){ return r.map(cell).join(","); }).join("\\n");
  var blob = new Blob(["\\ufeff" + csv], {type:"text/csv;charset=utf-8"});
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sales-history.csv";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 800);
  toast("Sales history exported as CSV ⬇");
}

/* ============================================================
   12. MODALS / CONFIRM
   ============================================================ */
function openOverlay(id){ document.getElementById(id).classList.add("open"); }
function closeOverlay(id){ document.getElementById(id).classList.remove("open"); }
function askConfirm(title, text, onYes){
  document.getElementById("confirmTitle").textContent = title;
  document.getElementById("confirmText").textContent = text;
  confirmCallback = onYes;
  openOverlay("confirmOverlay");
}
document.getElementById("confirmYes").addEventListener("click", function(){
  closeOverlay("confirmOverlay");
  if (confirmCallback) confirmCallback();
  confirmCallback = null;
});
/* Click outside a modal to close it; Esc closes too */
document.querySelectorAll(".overlay").forEach(function(ov){
  ov.addEventListener("click", function(e){ if (e.target === ov) ov.classList.remove("open"); });
});
document.addEventListener("keydown", function(e){
  if (e.key === "Escape") document.querySelectorAll(".overlay.open")
    .forEach(function(ov){ ov.classList.remove("open"); });
});
</script>
<script>
/* Backend sync: when served by app.js, shop data loads from and saves to
   the backend (data.json). If opened as a file, localStorage fallback works. */
(function(){
  if(location.protocol==='file:') return;
  var origSave=saveState, timer=null, synced=false;
  saveState=function(){
    origSave();
    if(!synced) return;
    clearTimeout(timer);
    timer=setTimeout(function(){
      fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(state)}).catch(function(){});
    },300);
  };
  fetch('/api/state').then(function(r){return r.json();}).then(function(s){
    if(s && s.products && s.sales){
      state=s; origSave(); synced=true;
      if(currentUser){ buildCategoryOptions(); showView(currentView); }
      console.log('Shop data loaded from backend (data.json)');
    }
  }).catch(function(){ synced=true; });
})();
</script>
</body>
</html>
`;
