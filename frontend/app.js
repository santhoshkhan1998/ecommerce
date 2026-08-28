// Use the current host so the application works locally and after AWS deployment.
const API_URL = '/api';
const productList = document.getElementById('product-list');
const cartCount = document.getElementById('cart-count');
const loginBtn = document.getElementById('login-btn');

function updateCartCount() {
  const items = JSON.parse(localStorage.getItem('demo-cart') || '[]');
  const total = items.reduce((sum, item) => sum + item.quantity, 0);
  cartCount.textContent = total;
}

async function fetchProducts() {
  try {
    const response = await fetch(`${API_URL}/products`);
    const products = await response.json();

    productList.innerHTML = products.map((product) => `
      <article class="card">
        <img src="${product.image}" alt="${product.name}" />
        <div class="card-body">
          <div class="muted">${product.category}</div>
          <h3>${product.name}</h3>
          <p>${product.description}</p>
          <div class="card-actions">
            <div class="price">$${product.price}</div>
            <button class="primary-btn" data-id="${product.id}">Add to cart</button>
          </div>
        </div>
      </article>
    `).join('');

    document.querySelectorAll('[data-id]').forEach((button) => {
      button.addEventListener('click', async () => {
        const productId = Number(button.dataset.id);
        const email = 'demo@example.com';

        await fetch(`${API_URL}/cart`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, productId, quantity: 1 })
        });

        const saved = JSON.parse(localStorage.getItem('demo-cart') || '[]');
        const found = saved.find((item) => item.productId === productId);
        if (found) {
          found.quantity += 1;
        } else {
          saved.push({ productId, quantity: 1 });
        }

        localStorage.setItem('demo-cart', JSON.stringify(saved));
        updateCartCount();
      });
    });
  } catch (error) {
    productList.innerHTML = '<p>Unable to load products.</p>';
  }
}

loginBtn.addEventListener('click', () => {
  window.location.href = '/login';
});

updateCartCount();
fetchProducts();
