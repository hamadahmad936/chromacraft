// =====================================================================
//  SERVICES PAGE (photo & videography services, added by the admin)
//  Services live in Firestore as one document: settings/services,
//  with an "items" array. Booking happens on WhatsApp.
// =====================================================================
async function loadServices() {
  const grid = document.getElementById("serviceGrid");
  if (!grid) return;
  grid.textContent = "";
  for (let i = 0; i < 3; i++) {
    const sk = document.createElement("div");
    sk.className = "skeleton-card";
    sk.innerHTML = '<div class="sk-img"></div><div class="sk-line"></div><div class="sk-line short"></div>';
    grid.appendChild(sk);
  }
  await SHOP_READY;

  let items = [];
  try {
    const doc = await db.collection("settings").doc("services").get();
    if (doc.exists) items = (doc.data() || {}).items || [];
  } catch (e) {
    console.error("Could not load services.", e);
  }
  items = items.filter(function (s) { return s && s.active !== false && s.name; });

  grid.textContent = "";

  if (!items.length) {
    const box = document.createElement("div");
    box.className = "services-empty";
    const p = document.createElement("p");
    p.textContent = "Our service packages are being updated. Message us on WhatsApp for wedding, event and shoot bookings — we will share packages and prices right away.";
    box.appendChild(p);
    if (hasWhatsApp()) {
      const a = document.createElement("a");
      a.className = "customize-btn";
      a.href = waLink(SHOP.whatsapp, "Assalam-o-Alaikum " + SHOP.name + ", I want details about your photo / videography services.");
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Ask on WhatsApp";
      box.appendChild(a);
    }
    grid.appendChild(box);
    return;
  }

  items.forEach(function (s) {
    const card = document.createElement("div");
    card.className = "service-card";

    const imgUrl = safeUrl(s.imageUrl);
    if (imgUrl) {
      const img = document.createElement("img");
      img.src = imgUrl;
      img.alt = s.name;
      img.loading = "lazy";
      card.appendChild(img);
    }

    const h3 = document.createElement("h3");
    h3.textContent = s.name;
    card.appendChild(h3);

    if (Number(s.priceFrom) > 0) {
      const price = document.createElement("p");
      price.className = "service-price";
      price.textContent = "Starting from " + formatPrice(s.priceFrom);
      card.appendChild(price);
    }

    if (s.description) {
      const desc = document.createElement("p");
      desc.className = "service-desc";
      desc.textContent = s.description;
      card.appendChild(desc);
    }

    if (hasWhatsApp()) {
      const a = document.createElement("a");
      a.className = "customize-btn";
      a.href = waLink(SHOP.whatsapp,
        "Assalam-o-Alaikum " + SHOP.name + ", I want to book your service: " + s.name + ". Please share details.");
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Book on WhatsApp";
      card.appendChild(a);
    }

    grid.appendChild(card);
  });
}

loadServices();
