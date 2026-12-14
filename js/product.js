// ===== SETTINGS (change these numbers) =====
const STUDIO_MAX_PHOTOS = 10;   // most photos a customer can upload with their design (optional)

const params = new URLSearchParams(window.location.search);
const productId = params.get("id");

const backLink = document.getElementById("backLink");
if (backLink && productId) {
  backLink.href = "product-detail.html?id=" + encodeURIComponent(productId);
  backLink.textContent = "\u2190 Back to product details";
}

const titleEl = document.getElementById("productTitle");
const priceEl = document.getElementById("productPrice");
const descEl = document.getElementById("productDesc");
const msg = document.getElementById("msg");
const addBtn = document.getElementById("addToCartBtn");
const studioThumbs = document.getElementById("studioThumbs");
const studioNotes = document.getElementById("studioNotes");
const totalText = document.getElementById("totalText");
const optionsBox = document.getElementById("optionsBox");
const sizeRow = document.getElementById("sizeRow");
const colorRow = document.getElementById("colorRow");
const sizeSelect = document.getElementById("sizeSelect");
const colorSelect = document.getElementById("colorSelect");
const qtyInput = document.getElementById("qtyInput");

let product = null;
let studioFiles = [];  // photos the customer uploads with their design (optional)
let needSize = false;
let needColor = false;

// ===== LOAD THE PRODUCT =====
async function loadProduct() {
  if (!productId) {
    titleEl.textContent = "No product selected. Go back to the home page.";
    return;
  }
  try {
    const doc = await db.collection("products").doc(productId).get();
    if (!doc.exists) {
      titleEl.textContent = "This product was not found.";
      return;
    }
    product = doc.data();
    if (product.active === false) {
      product = null;
      titleEl.textContent = "This product is not available right now.";
      addBtn.disabled = true;
      return;
    }
    titleEl.textContent = product.name;
    renderPriceBlock();
    descEl.textContent = product.description || "";
    setupOptions();
  } catch (e) {
    titleEl.textContent = "Could not load the product. Please refresh.";
    console.error(e);
  }
}

// ===== SIZE AND COLOR BOXES =====
function fillSelect(select, row, list, placeholder) {
  select.textContent = "";
  if (!Array.isArray(list) || list.length === 0) {
    row.style.display = "none";
    return false;
  }
  const first = document.createElement("option");
  first.value = "";
  first.textContent = placeholder;
  select.appendChild(first);
  list.forEach(function (value) {
    const o = document.createElement("option");
    o.value = value;
    o.textContent = value;
    select.appendChild(o);
  });
  row.style.display = "block";
  return true;
}

function setupOptions() {
  needSize = fillSelect(sizeSelect, sizeRow, product.sizes, "Choose a size");
  // show each size's own price in the dropdown, e.g. "24x36 - Rs 6,950"
  if (needSize && product.sizePrices) {
    Array.prototype.forEach.call(sizeSelect.options, function (o) {
      if (o.value && product.sizePrices[o.value] != null && Number(product.sizePrices[o.value]) > 0) {
        o.textContent = o.value + " - " + formatPrice(Number(product.sizePrices[o.value]));
      }
    });
  }
  needColor = fillSelect(colorSelect, colorRow, product.colors, "Choose a color");
  optionsBox.style.display = (needSize || needColor) ? "block" : "none";
  sizeSelect.addEventListener("change", function () {
    renderPriceBlock();
    updateTotal();
  });
}

function checkOptions() {
  if (needSize && !sizeSelect.value) {
    msg.textContent = "Please choose a size.";
    return false;
  }
  if (needColor && !colorSelect.value) {
    msg.textContent = "Please choose a color.";
    return false;
  }
  return true;
}

// ===== WHICH OPTION IS SELECTED =====
function getQty() {
  return clampQty(qtyInput.value);
}

// price of ONE item (size-specific when a size with its own price is chosen)
function currentPrice() {
  if (!product) return 0;
  const size = sizeSelect ? sizeSelect.value : "";
  return priceForSize(product, size);
}

// re-render the big price block when the chosen size changes its price
function renderPriceBlock() {
  if (!product) return;
  const size = sizeSelect ? sizeSelect.value : "";
  const unit = priceForSize(product, size);
  const pct = (size && product.sizePrices && Number(product.sizePrices[size]) > 0) ? 0 : discountPercent(product);
  priceEl.textContent = "";
  priceEl.className = "price-block";
  const now = document.createElement("span");
  now.className = "now-price";
  now.textContent = formatPrice(unit);
  priceEl.appendChild(now);
  if (pct > 0) {
    const was = document.createElement("s");
    was.className = "was-price";
    was.textContent = formatPrice(product.price);
    priceEl.appendChild(was);
    const badge = document.createElement("span");
    badge.className = "discount-badge";
    badge.textContent = "-" + pct + "%";
    priceEl.appendChild(badge);
  }
}

function updateTotal() {
  if (!product) {
    totalText.textContent = "";
    return;
  }
  const unit = currentPrice();
  const qty = getQty();
  totalText.textContent = qty > 1
    ? "Price: " + formatPrice(unit) + " x " + qty + " = " + formatPrice(unit * qty)
    : "Price for this item: " + formatPrice(unit);
}

qtyInput.addEventListener("input", updateTotal);
qtyInput.addEventListener("change", function () {
  qtyInput.value = getQty();
  updateTotal();
});

// details that every cart item carries
function itemDetails() {
  return {
    productId: productId,
    name: product.name,
    type: product.type,
    size: sizeSelect.value || "",
    color: colorSelect.value || "",
    qty: getQty()
  };
}

// ===== OPTIONAL DESIGN PHOTOS (free) =====
// Photos are optional now: if the customer uploads nothing, we design it
// ourselves and send the design on WhatsApp for confirmation before printing.
document.getElementById("studioFiles").addEventListener("change", function (e) {
  const files = Array.from(e.target.files);
  e.target.value = "";
  msg.textContent = "";

  for (const file of files) {
    if (studioFiles.length >= STUDIO_MAX_PHOTOS) {
      msg.textContent = "You can add up to " + STUDIO_MAX_PHOTOS + " photos.";
      break;
    }
    if (!file.type.startsWith("image/")) {
      msg.textContent = "Please choose image files only (JPG or PNG).";
      continue;
    }
    if (file.size > 10 * 1024 * 1024) {
      msg.textContent = "One image is too big. Maximum size is 10 MB.";
      continue;
    }
    studioFiles.push(file);
  }
  showStudioThumbs();
});

function showStudioThumbs() {
  studioThumbs.textContent = "";
  studioFiles.forEach(function (file, i) {
    const box = document.createElement("div");
    box.style.display = "inline-block";
    box.style.margin = "6px";
    box.style.textAlign = "center";

    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);
    img.width = 80;
    box.appendChild(img);
    box.appendChild(document.createElement("br"));

    const rm = document.createElement("button");
    rm.textContent = "Remove";
    rm.onclick = function () {
      studioFiles.splice(i, 1);
      showStudioThumbs();
    };
    box.appendChild(rm);

    studioThumbs.appendChild(box);
  });
}

async function addItemToCart() {
  const designUrls = [];
  for (let i = 0; i < studioFiles.length; i++) {
    msg.textContent = "Uploading photo " + (i + 1) + " of " + studioFiles.length + "...";
    designUrls.push(await uploadToImgBB(studioFiles[i]));
  }

  const item = itemDetails();
  item.mode = "studio";
  item.price = priceForSize(product, sizeSelect.value || "");
  item.designFee = 0;
  item.designUrl = designUrls[0] || "";
  item.designUrls = designUrls;
  item.previewUrl = designUrls[0] || "";
  item.notes = studioNotes.value.trim();
  addToCart(item);

  studioFiles = [];
  studioNotes.value = "";
  showStudioThumbs();
  return true;
}

// ===== ADD TO CART / BUY NOW BUTTONS =====
async function handleBuy(goToCart) {
  if (!product) return;
  msg.textContent = "";
  if (!checkOptions()) return;

  const btn = goToCart ? buyNowBtn : addBtn;
  btn.disabled = true;

  try {
    const added = await addItemToCart();

    if (added) {
      if (goToCart) {
        location.href = "cart.html";
        return;
      }
      flyToCart(btn);
      msg.textContent = "Added to cart! ";
      const link = document.createElement("a");
      link.href = "cart.html";
      link.textContent = "Go to cart";
      msg.appendChild(link);
    }
  } catch (e) {
    msg.textContent = e.message || "Something went wrong. Please try again.";
    console.error(e);
  } finally {
    btn.disabled = false;
  }
}

addBtn.addEventListener("click", function () { handleBuy(false); });
const buyNowBtn = document.getElementById("buyNowBtn");
if (buyNowBtn) buyNowBtn.addEventListener("click", function () { handleBuy(true); });

// Quantity stepper (− / +)
const qtyMinus = document.getElementById("qtyMinus");
const qtyPlus = document.getElementById("qtyPlus");
if (qtyMinus) qtyMinus.addEventListener("click", function () {
  qtyInput.value = clampQty(getQty() - 1);
  updateTotal();
});
if (qtyPlus) qtyPlus.addEventListener("click", function () {
  qtyInput.value = clampQty(getQty() + 1);
  updateTotal();
});

SHOP_READY.then(function () {
  renderDeliveryPanel(document.getElementById("deliveryPanel"));
  loadProduct().then(updateTotal);
});
