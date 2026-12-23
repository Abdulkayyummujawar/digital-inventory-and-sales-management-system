/**
 * Digital Inventory and Sales Management System — Backend API
 * Node.js + Express REST API with file-based JSON persistence.
 * No database installation needed for the demo. See database/schema.sql
 * for the equivalent MySQL design used as project reference.
 */
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 5000;
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

app.use(cors());
app.use(express.json());
if (fs.existsSync(FRONTEND_DIR)) app.use(express.static(FRONTEND_DIR));

/* ---------------- Demo users (presentation only, not real security) ---------------- */
const USERS = [
  { username: 'owner', password: 'shop123', name: 'Shop Owner', role: 'owner' },
  { username: 'staff', password: 'staff123', name: 'Billing Staff', role: 'staff' },
];
const tokens = new Map(); // token -> user (in memory, resets on restart)

/* ---------------- Database helpers ---------------- */
function loadDb() {
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  if (!db.sales || db.sales.length === 0) {
    db.sales = seedSales(db.products);
    saveDb(db);
  }
  return db;
}
function saveDb(db) {
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}
let db = loadDb();

/** Generate sample bills over the last 7 days so dashboard charts look alive. */
function seedSales(products) {
  const sales = [];
  const customers = ['Walk-in Customer', 'Priya Sharma', 'Rahul Patil', 'Sneha Kulkarni', 'Amit Desai'];
  const payments = ['Cash', 'UPI', 'Card'];
  let invoice = 1001;
  for (let dayAgo = 6; dayAgo >= 0; dayAgo--) {
    const billsToday = dayAgo === 0 ? 3 : 2;
    for (let b = 0; b < billsToday; b++) {
      const date = new Date();
      date.setDate(date.getDate() - dayAgo);
      date.setHours(10 + b * 3, 15 + b * 10, 0, 0);
      const items = [];
      const picks = [products[(dayAgo + b) % products.length], products[(dayAgo + b + 4) % products.length]];
      for (const p of picks) {
        const qty = 1 + ((dayAgo + b) % 3);
        items.push({ productId: p.id, name: p.name, price: p.price, qty, total: p.price * qty });
      }
      const subtotal = items.reduce((s, i) => s + i.total, 0);
      sales.push({
        id: crypto.randomUUID(),
        invoiceNo: 'INV-' + invoice++,
        customer: customers[(dayAgo + b) % customers.length],
        paymentMethod: payments[(dayAgo + b) % payments.length],
        items, subtotal, discountPercent: 0, discount: 0,
        gstPercent: 0, gst: 0, total: subtotal,
        createdAt: date.toISOString(),
      });
    }
  }
  return sales;
}

/* ---------------- Auth ---------------- */
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = USERS.find(u => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid username or password' });
  const token = crypto.randomBytes(24).toString('hex');
  tokens.set(token, { username: user.username, name: user.name, role: user.role });
  res.json({ token, user: { username: user.username, name: user.name, role: user.role } });
});

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.replace('Bearer ', '');
  if (!tokens.has(token)) return res.status(401).json({ error: 'Login required' });
  req.user = tokens.get(token);
  next();
}

/* ---------------- Health ---------------- */
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'Digital Inventory and Sales Management System API' }));

/* ---------------- Products ---------------- */
app.get('/api/products', (req, res) => {
  const { search = '', category = '' } = req.query;
  let list = db.products;
  if (search) list = list.filter(p => (p.name + ' ' + p.sku).toLowerCase().includes(search.toLowerCase()));
  if (category) list = list.filter(p => p.category === category);
  res.json(list);
});

app.post('/api/products', requireAuth, (req, res) => {
  const { name, category, price, quantity, lowStockLimit, unit } = req.body || {};
  if (!name || price == null || quantity == null)
    return res.status(400).json({ error: 'name, price and quantity are required' });
  const product = {
    id: crypto.randomUUID(),
    sku: 'SKU-' + String(db.products.length + 1).padStart(3, '0'),
    name, category: category || 'General',
    price: Number(price), quantity: Number(quantity),
    lowStockLimit: Number(lowStockLimit ?? 10), unit: unit || 'pcs',
  };
  db.products.push(product);
  saveDb(db);
  res.status(201).json(product);
});

app.put('/api/products/:id', requireAuth, (req, res) => {
  const product = db.products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const { name, category, price, quantity, lowStockLimit, unit } = req.body || {};
  if (name !== undefined) product.name = name;
  if (category !== undefined) product.category = category;
  if (price !== undefined) product.price = Number(price);
  if (quantity !== undefined) product.quantity = Number(quantity);
  if (lowStockLimit !== undefined) product.lowStockLimit = Number(lowStockLimit);
  if (unit !== undefined) product.unit = unit;
  saveDb(db);
  res.json(product);
});

app.delete('/api/products/:id', requireAuth, (req, res) => {
  const before = db.products.length;
  db.products = db.products.filter(p => p.id !== req.params.id);
  if (db.products.length === before) return res.status(404).json({ error: 'Product not found' });
  saveDb(db);
  res.json({ message: 'Product deleted' });
});

app.get('/api/low-stock', (req, res) => {
  res.json(db.products.filter(p => p.quantity <= p.lowStockLimit));
});

/* ---------------- Stock-in ---------------- */
app.get('/api/stock-ins', (req, res) => res.json([...db.stockIns].reverse()));

app.post('/api/stock-ins', requireAuth, (req, res) => {
  const { productId, quantity, supplier } = req.body || {};
  const product = db.products.find(p => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (!quantity || Number(quantity) <= 0) return res.status(400).json({ error: 'Quantity must be positive' });
  product.quantity += Number(quantity);
  const entry = {
    id: crypto.randomUUID(), productId, productName: product.name,
    quantity: Number(quantity), supplier: supplier || 'Supplier',
    createdAt: new Date().toISOString(),
  };
  db.stockIns.push(entry);
  saveDb(db);
  res.status(201).json({ entry, product });
});

/* ---------------- Billing / Sales ---------------- */
app.get('/api/sales', (req, res) => res.json([...db.sales].reverse()));

app.post('/api/sales', requireAuth, (req, res) => {
  const { items, customer, paymentMethod, discountPercent = 0, gstPercent = 0 } = req.body || {};
  if (!Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: 'At least one item is required' });

  // Validate stock first — block over-stock before changing anything.
  const lines = [];
  for (const item of items) {
    const product = db.products.find(p => p.id === item.productId);
    if (!product) return res.status(404).json({ error: 'Product not found: ' + item.productId });
    const qty = Number(item.qty);
    if (!qty || qty <= 0) return res.status(400).json({ error: 'Invalid quantity for ' + product.name });
    if (qty > product.quantity)
      return res.status(400).json({ error: `Only ${product.quantity} ${product.unit} of ${product.name} available` });
    lines.push({ product, qty });
  }

  // Deduct stock and build the bill.
  const billItems = lines.map(({ product, qty }) => {
    product.quantity -= qty;
    return { productId: product.id, name: product.name, price: product.price, qty, total: product.price * qty };
  });
  const subtotal = billItems.reduce((s, i) => s + i.total, 0);
  const discount = subtotal * Number(discountPercent) / 100;
  const gst = (subtotal - discount) * Number(gstPercent) / 100;
  const total = subtotal - discount + gst;

  const sale = {
    id: crypto.randomUUID(),
    invoiceNo: 'INV-' + (1001 + db.sales.length),
    customer: customer || 'Walk-in Customer',
    paymentMethod: paymentMethod || 'Cash',
    items: billItems, subtotal,
    discountPercent: Number(discountPercent), discount,
    gstPercent: Number(gstPercent), gst, total,
    createdAt: new Date().toISOString(),
  };
  db.sales.push(sale);
  saveDb(db);
  res.status(201).json(sale);
});

/* ---------------- Dashboard ---------------- */
app.get('/api/dashboard', (req, res) => {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekAgo = new Date(startOfDay); weekAgo.setDate(weekAgo.getDate() - 6);
  const monthAgo = new Date(startOfDay); monthAgo.setDate(monthAgo.getDate() - 29);
  const sumSince = from => db.sales
    .filter(s => new Date(s.createdAt) >= from)
    .reduce((sum, s) => sum + s.total, 0);

  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(startOfDay); day.setDate(day.getDate() - i);
    const next = new Date(day); next.setDate(next.getDate() + 1);
    last7Days.push({
      date: day.toISOString().slice(0, 10),
      total: db.sales.filter(s => { const d = new Date(s.createdAt); return d >= day && d < next; })
        .reduce((sum, s) => sum + s.total, 0),
    });
  }

  const soldByProduct = {};
  for (const sale of db.sales)
    for (const item of sale.items)
      soldByProduct[item.name] = (soldByProduct[item.name] || 0) + item.qty;
  const topSellers = Object.entries(soldByProduct)
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty).slice(0, 5);

  res.json({
    todaySales: sumSince(startOfDay),
    weekSales: sumSince(weekAgo),
    monthSales: sumSince(monthAgo),
    totalProducts: db.products.length,
    totalStockUnits: db.products.reduce((s, p) => s + p.quantity, 0),
    lowStockAlerts: db.products.filter(p => p.quantity <= p.lowStockLimit),
    last7Days, topSellers,
    recentSales: [...db.sales].reverse().slice(0, 5),
  });
});

/* ---------------- Start ---------------- */
app.listen(PORT, () => {
  console.log(`Digital Inventory & Sales API running at http://localhost:${PORT}`);
  console.log('Demo login: owner/shop123  |  staff/staff123');
});
