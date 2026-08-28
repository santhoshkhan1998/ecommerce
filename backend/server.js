import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { products } from './data/products.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 4000;

app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'login.html'));
});

// This endpoint only accepts POST requests (used by the login form's fetch call).
// Visiting it directly in the browser sends a GET request, so return a helpful message instead of a 404.
app.get('/api/auth/login', (req, res) => {
  res.status(405).json({ message: 'This endpoint only accepts POST requests. Visit /login to sign in.' });
});

const users = [
  { id: 'u1', name: 'Demo User', email: 'demo@example.com', password: '123456' }
];

const carts = new Map();
const orders = [];

const getCart = (email) => carts.get(email) || [];

app.get('/api/health', (req, res) => {
  res.json({ ok: true, message: 'Backend is running' });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = users.find((item) => item.email === email && item.password === password);

  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  return res.json({
    token: 'demo-token-for-' + user.id,
    user: {
      id: user.id,
      name: user.name,
      email: user.email
    }
  });
});

app.get('/api/products', (req, res) => {
  res.json(products);
});

app.get('/api/products/:id', (req, res) => {
  const product = products.find((item) => item.id === Number(req.params.id));
  if (!product) {
    return res.status(404).json({ message: 'Product not found' });
  }
  return res.json(product);
});

app.get('/api/cart', (req, res) => {
  const email = req.query.email || 'demo@example.com';
  const cart = getCart(email);

  const enriched = cart.map((item) => {
    const product = products.find((p) => p.id === item.productId);
    return {
      ...item,
      product,
      total: Number((product?.price || 0) * item.quantity).toFixed(2)
    };
  });

  const total = enriched.reduce((sum, item) => sum + Number(item.total), 0);

  res.json({ items: enriched, total: Number(total.toFixed(2)) });
});

app.post('/api/cart', (req, res) => {
  const { email = 'demo@example.com', productId, quantity = 1 } = req.body || {};
  const product = products.find((item) => item.id === Number(productId));

  if (!product) {
    return res.status(404).json({ message: 'Product not found' });
  }

  const current = getCart(email);
  const existingItem = current.find((item) => item.productId === Number(productId));

  if (existingItem) {
    existingItem.quantity += Number(quantity);
  } else {
    current.push({ productId: Number(productId), quantity: Number(quantity) });
  }

  carts.set(email, current);
  return res.status(201).json({ message: 'Item added to cart', cart: current });
});

app.put('/api/cart/:productId', (req, res) => {
  const { email = 'demo@example.com', quantity } = req.body || {};
  const productId = Number(req.params.productId);
  const current = getCart(email);
  const item = current.find((entry) => entry.productId === productId);

  if (!item) {
    return res.status(404).json({ message: 'Cart item not found' });
  }

  item.quantity = Number(quantity);
  carts.set(email, current);
  return res.json({ message: 'Cart updated', cart: current });
});

app.delete('/api/cart/:productId', (req, res) => {
  const email = req.query.email || 'demo@example.com';
  const productId = Number(req.params.productId);
  const current = getCart(email).filter((item) => item.productId !== productId);
  carts.set(email, current);
  return res.json({ message: 'Item removed', cart: current });
});

app.post('/api/orders/checkout', (req, res) => {
  const { email = 'demo@example.com', shipping } = req.body || {};
  const currentCart = getCart(email);

  if (!currentCart.length) {
    return res.status(400).json({ message: 'Cart is empty' });
  }

  const subtotal = currentCart.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.productId);
    return sum + Number((product?.price || 0) * item.quantity);
  }, 0);

  const order = {
    id: `ORD-${Date.now()}`,
    email,
    shipping: shipping || { firstName: 'Demo', lastName: 'User', address: '123 Main St' },
    items: currentCart,
    total: Number(subtotal.toFixed(2)),
    status: 'Processing',
    createdAt: new Date().toISOString()
  };

  orders.unshift(order);
  carts.delete(email);

  return res.status(201).json({ message: 'Order created', order });
});

app.get('/api/orders', (req, res) => {
  const email = req.query.email || 'demo@example.com';
  const userOrders = orders.filter((order) => order.email === email);
  res.json(userOrders);
});

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
