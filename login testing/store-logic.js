import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

import {
  updateDoc,
  doc,
  getDoc,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js"; // Ensure getDoc & query are imported

// 1. CONFIGURATION & INITIALIZATION
const firebaseConfig = {
  apiKey: "AIzaSyCWYWjDG77Ywrg5i_E7Fhid18SVUyBEhmo",
  authDomain: "login-form-e0a9e.firebaseapp.com",
  projectId: "login-form-e0a9e",
  storageBucket: "login-form-e0a9e.firebasestorage.app",
  messagingSenderId: "133416866580",
  appId: "1:133416866580:web:bdd8224d5689478baca801",
  measurementId: "G-KJZFGZ3J25",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// GLOBAL STATE
let cart = [];
let currentUser = null;

// --- AUTHENTICATION & UI SYNC (UPDATED) ---
onAuthStateChanged(auth, (user) => {
  // Target the login/logout button specifically by its ID
  const authBtn = document.getElementById("auth-trigger-btn");
  const trackBtn = document.getElementById("track-orders-btn");

  if (user) {
    currentUser = user;
    if (authBtn) {
      authBtn.innerText = "Logout";
      authBtn.href = "#";
      authBtn.onclick = (e) => {
        e.preventDefault();
        signOut(auth).then(() => window.location.reload());
      };
    }

    // Show "My Orders" button when logged in
    if (trackBtn) {
      trackBtn.style.display = "inline-block";
    }
  } else {
    currentUser = null;
    if (authBtn) {
      authBtn.innerText = "Login / Register";
      authBtn.href = "index.html";
      authBtn.onclick = null;
    }

    // Hide "My Orders" button when logged out
    if (trackBtn) {
      trackBtn.style.display = "none";
    }
  }
});

// --- UPDATED PRODUCT RENDERER WITH LIVE STOCK & STEPPER ---
async function displayProducts() {
  const gridContainer = document.getElementById("masonry-grid");
  if (!gridContainer) return;

  gridContainer.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 50px;"><p>Fetching goods...</p></div>`;

  try {
    const querySnapshot = await getDocs(collection(db, "products"));
    gridContainer.innerHTML = "";

    if (querySnapshot.empty) {
      gridContainer.innerHTML = `<p style="grid-column: 1/-1; text-align: center;">No products in database.</p>`;
      return;
    }

    querySnapshot.forEach((docSnap) => {
      const p = docSnap.data();
      const prodId = docSnap.id;
      const qty = parseInt(p.quantity) || 0;

      if (qty <= 0) return;

      const card = document.createElement("div");
      card.className = "product-card";
      card.setAttribute("data-vendor", p.vendorName || "Admin");

      // SAFETY FIX: Force these to strings so .replace() and .toUpperCase() never crash
      const categoryText = String(p.category || "General")
        .replace("_", " ")
        .toUpperCase();
      const typeText = String(p.type || "Retail").toUpperCase();
      const productImage =
        p.imageUrl || p.image || "https://via.placeholder.com/300";

      card.setAttribute("data-cat", p.category); // Option 1: Set it via JS attribute
      card.classList.add("product-card");

      card.innerHTML = `
        <img src="${productImage}" alt="${p.name}" class="product-image">
        <div class="product-info">
            <p class="p-category">${categoryText} | ${typeText}</p>
            <h3 class="p-name">${p.name}</h3>
            <div style="display: flex; justify-content: space-between; align-items: center; margin: 5px 0;">
                <p class="p-price" style="margin: 0;">GHS ${(parseFloat(p.price) || 0).toFixed(2)}</p>
                <span style="color: #2e7d32; font-weight: 500; font-size: 0.85rem;">In Stock (${qty})</span>
            </div>
            <div class="qty-stepper">
                <button class="qty-btn" onclick="this.nextElementSibling.value = Math.max(1, parseInt(this.nextElementSibling.value) - 1)">-</button>
                <input type="text" class="qty-input" value="1" readonly>
                <button class="qty-btn" onclick="let input = this.previousElementSibling; if(parseInt(input.value) < ${qty}) input.value = parseInt(input.value) + 1">+</button>
        </div>

        <button class="add-btn" data-id="${prodId}" >Add to Cart</button>
        </div>
      `;
      gridContainer.appendChild(card);
    });

    if (typeof initializeRevealObserver === "function") {
      initializeRevealObserver();
    }
  } catch (error) {
    console.error("Error fetching products: ", error);
    gridContainer.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: red;">Failed to load store.</p>`;
  }
}

function initializeRevealObserver() {
  const cards = document.querySelectorAll(".product-card");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("reveal");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 },
  );
  cards.forEach((card) => observer.observe(card));
}

// --- CART & SEARCH OPERATIONS ---
function updateCartUI() {
  const container = document.getElementById("cart-items-container");
  const totalEl = document.getElementById("cart-total");
  const countEl = document.getElementById("cart-count");

  container.innerHTML = "";
  let total = 0;
  let totalItems = 0;

  cart.forEach((item, index) => {
    const qty = item.quantitySelected || 1;
    const itemSubtotal = item.price * qty;
    total += itemSubtotal;
    totalItems += qty;

    container.innerHTML += `
      <div class="cart-item" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #f0f0f0;">
          <div style="display: flex; align-items: center; gap: 10px;">
              <img src="${item.image}" width="50" style="border-radius: 4px; object-fit: cover;">
              <div>
                  <h4 style="margin: 0; font-size: 0.95rem;">${item.name} <span style="color: var(--accent);">x${qty}</span></h4>
                  <p style="margin: 2px 0 0; font-size: 0.85rem; color: #7d7571;">Total: GHS ${itemSubtotal.toFixed(2)}</p>
                  <span style="font-size: 0.75rem; color: #bfa17f; font-weight: 500;">Vendor: ${item.vendorName}</span>
              </div>
          </div>
          <button class="remove-cart-item" data-index="${index}" style="background: transparent; border: none; color: #e74c3c; cursor: pointer; font-size: 1.2rem;">×</button>
      </div>
    `;
  });

  totalEl.innerText = `GHS ${total.toFixed(2)}`;
  countEl.innerText = totalItems;
}

// --- REFINED CLICK ROUTINES ---
document.addEventListener("click", (e) => {
  const card = e.target.closest(".product-card");

  // Logic for elements inside a Product Card
  if (card) {
    const qtyInput = card.querySelector(".qty-input");
    const plusBtn = card.querySelector(".plus-btn");
    const minusBtn = card.querySelector(".minus-btn");

    // 1. Plus Button Action
    if (e.target.classList.contains("plus-btn")) {
      let val = parseInt(qtyInput.value) || 1;
      const max = parseInt(qtyInput.getAttribute("data-max")) || 1;
      if (val < max) {
        val++;
        qtyInput.value = val;
        if (minusBtn) minusBtn.disabled = false;
      }
      if (val === max && plusBtn) plusBtn.disabled = true;
    }

    // 2. Minus Button Action
    if (e.target.classList.contains("minus-btn")) {
      let val = parseInt(qtyInput.value) || 1;
      if (val > 1) {
        val--;
        qtyInput.value = val;
        if (plusBtn) plusBtn.disabled = false;
      }
      if (val === 1 && minusBtn) minusBtn.disabled = true;
    }

    // 3. Add to Cart Action
    if (e.target.classList.contains("add-btn")) {
      const productName = card.querySelector(".p-name").innerText;
      const priceText = card.querySelector(".p-price").innerText;
      const productPrice = parseFloat(priceText.replace("GHS ", ""));
      const productImage = card.querySelector(".product-image").src;
      const productVendor =
        card.getAttribute("data-vendor") || "No Vendor Found";

      const qtySelected = parseInt(qtyInput.value) || 1;
      const existingIndex = cart.findIndex((item) => item.name === productName);

      if (existingIndex > -1) {
        cart[existingIndex].quantitySelected += qtySelected;
      } else {
        cart.push({
          name: productName,
          price: productPrice,
          image: productImage,
          vendorName: productVendor,
          paymentStatus: "Unpaid",
          packingStatus: "Pending",
          quantitySelected: qtySelected,
        });
      }

      // Reset Stepper UI
      qtyInput.value = 1;
      if (minusBtn) minusBtn.disabled = true;
      if (plusBtn) plusBtn.disabled = false;

      updateCartUI();

      // Trigger Toast
      if (typeof showToast === "function") {
        showToast(`Added ${qtySelected}x ${productName} to cart!`);
      }
    }
  } // Ends the "if (card)" block

  // 4. Remove from Cart Action
  if (e.target.classList.contains("remove-cart-item")) {
    const removeIdx = parseInt(e.target.getAttribute("data-index"));
    cart.splice(removeIdx, 1);
    updateCartUI();
  }

  // 5. Category Filtering
  if (e.target.classList.contains("filter-btn")) {
    document
      .querySelectorAll(".filter-btn")
      .forEach((btn) => btn.classList.remove("active"));
    e.target.classList.add("active");

    const selectedCat = e.target.getAttribute("data-category");
    document.querySelectorAll(".product-card").forEach((c) => {
      const cardCat = c.getAttribute("data-cat");
      c.style.display =
        selectedCat === "all" || cardCat === selectedCat ? "flex" : "none";
    });
  }
}); // <--- THIS WAS THE MISSING CLOSURE

function showToast(message) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<span>🛒</span> ${message}`;

  container.appendChild(toast);

  // Remove the toast from the DOM after it fades out (3 seconds total)
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

// --- SEARCH LOGIC ---
const productSearch = document.getElementById("product-search");
const searchTrigger = document.getElementById("search-trigger");

function performSearch() {
  const allFilterBtn = document.querySelector('[data-category="all"]');
  if (allFilterBtn && !allFilterBtn.classList.contains("active")) {
    allFilterBtn.click();
  }

  const searchTerm = productSearch.value.toLowerCase().trim();
  const productCards = document.querySelectorAll(".product-card");

  productCards.forEach((card) => {
    const productName = card.querySelector(".p-name").innerText.toLowerCase();
    const productCat = (card.getAttribute("data-cat") || "").toLowerCase();

    if (productName.includes(searchTerm) || productCat.includes(searchTerm)) {
      card.style.display = "flex";
    } else {
      card.style.display = "none";
    }
  });
}

if (productSearch) productSearch.addEventListener("input", performSearch);
if (searchTrigger) searchTrigger.addEventListener("click", performSearch);

// Sidebar Controls
document.querySelector(".cart-container")?.addEventListener("click", () => {
  document.getElementById("cart-sidebar").classList.add("open");
  document.getElementById("cart-overlay").style.display = "block";
});

document.getElementById("close-cart")?.addEventListener("click", () => {
  document.getElementById("cart-sidebar").classList.remove("open");
  document.getElementById("cart-overlay").style.display = "none";
});

// --- CHECKOUT & MODAL LOGIC ---
document.getElementById("checkout-btn")?.addEventListener("click", () => {
  if (!currentUser) {
    alert("You must be logged in to complete your purchase.");
    window.location.href = "index.html";
    return;
  }
  if (cart.length === 0) {
    alert("Your cart is empty!");
    return;
  }

  document.getElementById("cart-sidebar").classList.remove("open");
  document.getElementById("cart-overlay").style.display = "none";
  document.getElementById("summary-count").innerText = cart.length;
  document.getElementById("summary-total").innerText =
    document.getElementById("cart-total").innerText;
  document.getElementById("checkout-modal").style.display = "block";
});

const checkoutModal = document.getElementById("checkout-modal");
const closeModalBtn = document.getElementById("close-checkout");
if (closeModalBtn) {
  closeModalBtn.onclick = () => {
    checkoutModal.style.display = "none";
  };
}

// Function to generate a random 6-digit alphanumeric code
function generateHandoffCode() {
  // Generates a random string, takes 6 characters, and converts to Uppercase
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// --- FINAL LOGISTICS SUBMISSION & BULK STOCK RESERVATION ---
document
  .getElementById("checkout-form")
  ?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const totalRaw = document
      .getElementById("summary-total")
      .innerText.replace("GHS ", "");

    const orderData = {
      customerName: document.getElementById("cust-name").value,
      customerId: currentUser.uid,
      customerEmail: currentUser.email,
      deliveryAddress: document.getElementById("address").value,
      phone: document.getElementById("phone").value,
      deliveryType: document.getElementById("delivery-type").value,
      paymentMethod: document.getElementById("payment-method").value,
      items: cart,
      total: parseFloat(totalRaw) || 0,
      status: "Pending",
      handoffCode: generateHandoffCode(),
      createdAt: serverTimestamp(),
    };

    try {
      const productsRef = collection(db, "products");

      for (const item of cart) {
        const q = query(productsRef, where("name", "==", item.name));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          const productDoc = querySnapshot.docs[0];
          const productData = productDoc.data();
          const currentStock = parseInt(productData.quantity) || 0;
          const qtyBought = parseInt(item.quantitySelected) || 1;
          const newStock = Math.max(0, currentStock - qtyBought);

          await updateDoc(doc(db, "products", productDoc.id), {
            quantity: newStock,
          });
        }
      }

      await addDoc(collection(db, "orders"), orderData);

      // --- NEW SUCCESS UI LOGIC ---
      // 1. Set the code in the new modal
      const codeDisplay = document.getElementById("display-handoff-code");
      if (codeDisplay) codeDisplay.innerText = orderData.handoffCode;

      // 2. Hide the checkout modal and show the success modal
      if (typeof checkoutModal !== "undefined")
        checkoutModal.style.display = "none";
      const successModal = document.getElementById("success-modal");
      if (successModal) successModal.style.display = "block";

      // 3. Clear the cart
      cart = [];
      updateCartUI();
    } catch (error) {
      console.error("Order Checkout & Stock Update Error: ", error);
      alert("There was an issue processing your order. Please try again.");
    }
  });

// Logic to close the success modal
document.getElementById("close-success-btn")?.addEventListener("click", () => {
  const successModal = document.getElementById("success-modal");
  if (successModal) successModal.style.display = "none";
});

// --- CUSTOMER TRACKING MODAL LOGIC ---

const trackingModal = document.getElementById("tracking-modal");
const trackOrdersBtn = document.getElementById("track-orders-btn");
const closeTrackingBtn = document.getElementById("close-tracking");
const loader = document.getElementById("tracking-loader");
const container = document.getElementById("orders-list-container");

if (trackOrdersBtn) {
  trackOrdersBtn.addEventListener("click", async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    // Open Tracking Modal
    if (trackingModal) trackingModal.style.display = "block";
    if (loader) loader.style.display = "block";
    if (container) {
      container.style.display = "none";
      container.innerHTML = "";
    }

    try {
      // Query orders matching current user
      const q = query(
        collection(db, "orders"),
        where("customerId", "==", currentUser.uid),
      );

      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        if (container) {
          container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #7d7571;">
                <p>You haven't placed any orders yet.</p>
            </div>
          `;
        }
      } else {
        const sortedOrders = [];
        querySnapshot.forEach((doc) => {
          sortedOrders.push({ id: doc.id, ...doc.data() });
        });

        // Chronological Sort: Newest First
        sortedOrders.sort((a, b) => {
          const tA = a.createdAt?.seconds || 0;
          const tB = b.createdAt?.seconds || 0;
          return tB - tA;
        });

        sortedOrders.forEach((order) => {
          const dateStr = order.createdAt
            ? new Date(order.createdAt.seconds * 1000).toLocaleDateString()
            : "Processing...";

          let statusClass = "status-pending";
          let displayStatus = order.status || "Pending";
          if (displayStatus.toLowerCase() === "packed")
            statusClass = "status-packed";
          if (
            displayStatus.toLowerCase() === "out for delivery" ||
            displayStatus.toLowerCase() === "picked up"
          ) {
            statusClass = "status-delivery";
            displayStatus = "Out for Delivery";
          }
          if (
            displayStatus.toLowerCase() === "completed" ||
            displayStatus.toLowerCase() === "delivered"
          ) {
            statusClass = "status-completed";
            displayStatus = "Delivered";
          }

          let itemsListHTML = "";
          if (Array.isArray(order.items)) {
            order.items.forEach((item) => {
              const itemQty = item.quantitySelected || 1;
              const unitPrice = parseFloat(item.price) || 0;
              itemsListHTML += `
                <div class="order-item-row">
                    <span>${item.name} <strong>x${itemQty}</strong></span>
                    <span>GHS ${(unitPrice * itemQty).toFixed(2)}</span>
                </div>
              `;
            });
          }

          let driverHTML = "";
          if (order.assignedDriver) {
            driverHTML = `
              <div class="driver-info-box" style="background-color: #fdfaf7; border-left: 3px solid var(--accent); padding: 8px 12px; margin-top: 10px; border-radius: 0 6px 6px 0; font-size: 0.85rem;">
                  <strong>🚴 Assigned Courier:</strong> ${order.assignedDriver} 
                  <span style="float: right; font-weight: bold; color: var(--earth-green);">En Route</span>
              </div>
            `;
          }

          if (container) {
            container.innerHTML += `
              <div class="order-history-card" style="border: 1px solid #e0dbd5; border-radius: 8px; padding: 15px; margin-bottom: 15px; background-color: #fff;">
                  <div class="order-history-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f2ede8; padding-bottom: 10px; margin-bottom: 10px;">
                      <div>
                          <span class="order-id" style="font-family: monospace; font-weight: bold; color: #7d7571;">ID: #${order.id.substring(0, 8)}</span>
                          <div style="font-size: 0.8rem; color: #7d7571; margin-top: 2px;">Ordered on: ${dateStr}</div>
                      </div>
                      <span class="status-badge ${statusClass}">${displayStatus}</span>
                  </div>
                  <div style="padding: 5px 0;">
                      ${itemsListHTML}
                  </div>
                  <div style="display: flex; justify-content: space-between; font-weight: bold; margin-top: 10px; border-top: 1px dashed #f2ede8; padding-top: 10px;">
                      <span>Total Amount Paid</span>
                      <span style="color: var(--accent);">${typeof order.total === "number" ? "GHS " + order.total.toFixed(2) : order.total}</span>
                  </div>
                  ${driverHTML}
              </div>
            `;
          }
        });
      }

      if (loader) loader.style.display = "none";
      if (container) container.style.display = "block";
    } catch (error) {
      console.error("Error rendering order history: ", error);
      if (container)
        container.innerHTML = `<p style="color: #c0392b; text-align: center;">Failed to load order tracking history.</p>`;
      if (loader) loader.style.display = "none";
      if (container) container.style.display = "block";
    }
  });
}

// Close tracking modal routines
if (closeTrackingBtn) {
  closeTrackingBtn.addEventListener("click", () => {
    if (trackingModal) trackingModal.style.display = "none";
  });
}

window.addEventListener("click", (e) => {
  if (e.target === trackingModal) {
    if (trackingModal) trackingModal.style.display = "none";
  }
});

// This tells the browser to run the logic as soon as the page is ready
window.addEventListener("DOMContentLoaded", () => {
  displayProducts();
});
