// USD -> INR conversion, working search, buy, catalog)
window.addEventListener("DOMContentLoaded", () => {
  // ---------- CONFIG ----------
  const USD_TO_INR = 83; // adjust conversion rate here

  // ---------- STATE ----------
  let RAW_JSON = [];
  let filteredCars = [];
  let picked = [];

  // ---------- ELEMENTS ----------
  const carGrid = document.getElementById("carGrid");
  const countPill = document.getElementById("countPill");
  const compareArea = document.getElementById("compareArea");
  const suggestBox = document.getElementById("suggestBox");
  const suggestTitle = document.getElementById("suggestTitle");
  const suggestWhy = document.getElementById("suggestWhy");
  const suggestDetails = document.getElementById("suggestDetails");
  const qInput = document.getElementById("q");
  const fuelSelect = document.getElementById("fuel");
  const priceInput = document.getElementById("priceMax");
  const searchBtn = document.getElementById("searchBtn");
  const compareBtn = document.getElementById("compareBtn");

  // ---------- UTIL ----------
  function parsePriceFromString(s) {
    if (s == null) return 0;
    const digits = String(s).replace(/[^0-9]/g, "");
    const n = Number(digits);
    return Number.isNaN(n) ? 0 : n;
  }
  function formatRupee(n) {
    if (!n && n !== 0) return "₹0";
    return "₹" + Number(n).toLocaleString("en-IN");
  }

  // ---------- RENDER ----------
  function renderCars(list) {
    carGrid.innerHTML = "";
    if (!list || list.length === 0) {
      carGrid.innerHTML = `<p style="color:#95a3b3;text-align:center;margin-top:20px">No cars found</p>`;
      return;
    }

    list.forEach((car, idx) => {
      const card = document.createElement("div");
      card.className = "car-card";
      card.dataset.idx = idx;

      const isPicked = picked.includes(car);

      const usdDisplay = car.usd && car.usd > 0 ? `$${car.usd.toLocaleString()}` : "";
      const priceDisplay = car.priceINR ? formatRupee(car.priceINR) : (usdDisplay ? `${usdDisplay}` : "");

      card.innerHTML = `
        <img src="${car.image}" alt="${escapeHtml(car.model || car.id)}" onclick="openLightbox('${escapeHtmlAttr(car.image)}')">
        <div class="meta">
          <h4>${escapeHtml(car.brand || "")} ${escapeHtml(car.model || "")}</h4>
          <span class="tag">${escapeHtml(car.fuel || "")}</span>
          <div class="price" style="margin-top:8px;font-weight:600">${priceDisplay}${usdDisplay && car.priceINR ? ` <small style="opacity:.7">(${usdDisplay})</small>` : ''}</div>
        </div>
        <div style="display:flex;gap:8px;justify-content:center;padding:12px;">
          <button class="pick-btn ${isPicked ? "active" : ""}" data-idx="${idx}">${isPicked ? "Picked" : "Pick"}</button>
          <button class="buy-btn" data-idx="${idx}">Buy</button>
        </div>
      `;

      carGrid.appendChild(card);
    });

    carGrid.querySelectorAll(".pick-btn").forEach(btn => {
      btn.onclick = () => togglePick(Number(btn.dataset.idx));
    });
    carGrid.querySelectorAll(".buy-btn").forEach(btn => {
      btn.onclick = () => buyCar(Number(btn.dataset.idx));
    });
  }

  // ---------- HELPERS ----------
  function escapeHtml(s) {
    if (!s) return "";
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  }
  function escapeHtmlAttr(s) {
    return escapeHtml(s).replace(/"/g, '&quot;');
  }

  // ---------- PICK ----------
  function togglePick(idx) {
    const car = filteredCars[idx];
    if (!car) return;
    if (picked.includes(car)) {
      picked = picked.filter(c => c !== car);
    } else {
      if (picked.length >= 3) {
        alert("You can only pick up to 3 cars!");
        return;
      }
      picked.push(car);
    }
    countPill.textContent = `${picked.length} selected`;
    renderCars(filteredCars);
    compareArea.innerHTML = "";
    suggestBox.style.display = "none";
  }

  // ---------- LOCAL STORAGE CATALOG ----------
  function addToCatalog(car) {
    try {
      const key = "myCatalog";
      const raw = JSON.parse(localStorage.getItem(key) || "[]");
      const entry = {
        id: car.id || (car.brand + "-" + car.model),
        brand: car.brand,
        model: car.model,
        usd: car.usd || 0,
        priceINR: car.priceINR || 0,
        image: car.image || "",
        raw: car.raw || {},
        addedAt: Date.now()
      };
      raw.push(entry);
      localStorage.setItem(key, JSON.stringify(raw));
      return entry;
    } catch (err) {
      console.error("Failed to write catalog to localStorage", err);
      return null;
    }
  }
  window.addToCatalog = addToCatalog;

  // ---------- BUY ----------
  function buyCar(idx) {
    const car = filteredCars[idx];
    if (!car) return;
    const entry = addToCatalog(car);
    if (!entry) {
      alert("Could not add to catalog.");
      return;
    }
    localStorage.setItem("lastPurchase", JSON.stringify({ id: entry.id, ts: entry.addedAt }));
    const url = `purchase.html?car=${encodeURIComponent(entry.id)}`;
    window.location.href = url;
  }

  // ---------- FILTERS ----------
  function applyFilters() {
    const q = qInput.value.trim().toLowerCase();
    const fuel = (fuelSelect && fuelSelect.value) ? fuelSelect.value : "all";
    const priceMax = priceInput && priceInput.value !== "" ? Number(priceInput.value) : Infinity;

    filteredCars = RAW_JSON.filter(car => {
      const brand = (car.brand || "").toString().toLowerCase();
      const model = (car.model || "").toString().toLowerCase();
      const id = (car.id || "").toString().toLowerCase();
      const rawName = (car.raw && (car.raw["Cars Names"] || car.raw.name) || "").toString().toLowerCase();
      const rawBrand = (car.raw && (car.raw["Company Names"] || car.raw.brand) || "").toString().toLowerCase();

      const matchesSearch = q === "" ||
        brand.includes(q) ||
        model.includes(q) ||
        id.includes(q) ||
        rawName.includes(q) ||
        rawBrand.includes(q);

      const matchesFuel = fuel === "all" || (car.fuel || "").toLowerCase() === fuel.toLowerCase();
      const priceINR = Number(car.priceINR || 0);
      const matchesPrice = priceINR <= priceMax;

      return matchesSearch && matchesFuel && matchesPrice;
    });

    renderCars(filteredCars);

    if (q && filteredCars.length > 0) {
      const firstCard = carGrid.querySelector('.car-card[data-idx="0"]');
      if (firstCard) {
        firstCard.scrollIntoView({ behavior: "smooth", block: "center" });
        firstCard.style.outline = "3px solid rgba(0,200,255,0.6)";
        setTimeout(() => { firstCard.style.outline = ""; }, 1800);
      }
    }
  }

  // ---------- COMPARE & SUGGEST ----------
  function compareCars() {
    if (picked.length < 2) {
      alert("Pick at least 2 cars to compare!");
      return;
    }
    const wSafety = Number(document.getElementById("wSafety").value) || 0;
    const wMileage = Number(document.getElementById("wMileage").value) || 0;
    const wPerf = Number(document.getElementById("wPerf").value) || 0;
    const wPrice = Number(document.getElementById("wPrice").value) || 0;

    const total = wSafety + wMileage + wPerf + wPrice || 1;
    const weights = {
      safety: wSafety / total,
      mileage: wMileage / total,
      performance: wPerf / total,
      price: wPrice / total,
    };

    const maxSafety = Math.max(...picked.map(c => parseFloat(c.safety) || 0)) || 1;
    const maxMileage = Math.max(...picked.map(c => parseFloat(c.mileage) || 0)) || 1;
    const maxPerformance = Math.max(...picked.map(c => parseFloat(c.performance) || 0)) || 1;
    const minPrice = Math.min(...picked.map(c => parseFloat(c.priceINR) || Infinity)) || 1;

    const scores = picked.map(car => {
      const safetyScore = (parseFloat(car.safety) || 0) / maxSafety * 100;
      const mileageScore = (parseFloat(car.mileage) || 0) / maxMileage * 100;
      const performanceScore = (parseFloat(car.performance) || 0) / maxPerformance * 100;
      const priceScore = minPrice / (parseFloat(car.priceINR) || 1) * 100;

      const score =
        safetyScore * weights.safety +
        mileageScore * weights.mileage +
        performanceScore * weights.performance +
        priceScore * weights.price;

      return { car, score, safety: car.safety, mileage: car.mileage, performance: car.performance, priceINR: car.priceINR };
    });

    scores.sort((a, b) => b.score - a.score);

    let html = `<table style="width:100%;border-collapse:collapse;">
      <tr style="text-align:left"><th>Car</th><th>Safety</th><th>Mileage</th><th>Performance</th><th>Price</th></tr>`;
    scores.forEach(s => {
      html += `<tr>
        <td>${escapeHtml(s.car.brand)} ${escapeHtml(s.car.model)}</td>
        <td>${s.safety}</td>
        <td>${s.mileage}</td>
        <td>${s.performance}</td>
        <td>${formatRupee(s.priceINR)}</td>
      </tr>`;
    });
    html += `</table>`;
    compareArea.innerHTML = html;

    const best = scores[0].car;
    suggestBox.style.display = "block";
    suggestTitle.textContent = `We Suggest: ${best.brand} ${best.model}`;
    suggestWhy.textContent = `Based on your selected weights, this car scores highest.`;

    suggestDetails.innerHTML = `
      <img src="${escapeHtmlAttr(best.image)}" alt="${escapeHtml(best.model)}" class="suggest-img" onclick="openLightbox('${escapeHtmlAttr(best.image)}')">
      <ul style="margin-top:10px;">
        <li><b>Engine:</b> ${escapeHtml(best.raw?.Engines || "N/A")}</li>
        <li><b>Capacity:</b> ${escapeHtml(best.raw?.["CC/Battery Capacity"] || "N/A")}</li>
        <li><b>HorsePower:</b> ${escapeHtml(best.raw?.HorsePower || "N/A")}</li>
        <li><b>Top Speed:</b> ${escapeHtml(best.raw?.["Total Speed"] || "N/A")}</li>
        <li><b>0-100 km/h:</b> ${escapeHtml(best.raw?.["Performance(0 - 100 )KM/H"] || "N/A")}</li>
        <li><b>Seats:</b> ${escapeHtml(String(best.raw?.Seats || "N/A"))}</li>
        <li><b>Torque:</b> ${escapeHtml(best.raw?.Torque || "N/A")}</li>
        <li><b>Price:</b> ${best.priceINR ? formatRupee(best.priceINR) : (best.usd ? `$${best.usd}` : "N/A")}</li>
      </ul>
      <div style="margin-top:10px">
        <button id="suggestBuyBtn" class="btn">Buy Now</button>
      </div>
    `;

    const suggestBuyBtn = document.getElementById("suggestBuyBtn");
    if (suggestBuyBtn) {
      suggestBuyBtn.onclick = () => {
        const entry = addToCatalog(best);
        localStorage.setItem("lastPurchase", JSON.stringify({ id: entry.id, ts: entry.addedAt }));
        window.location.href = `purchase.html?car=${encodeURIComponent(entry.id)}`;
      };
    }
  }

  // ---------- LIGHTBOX ----------
  window.openLightbox = function (src) {
    const lightbox = document.createElement("div");
    lightbox.id = "lightbox";
    lightbox.style.position = "fixed";
    lightbox.style.top = "0";
    lightbox.style.left = "0";
    lightbox.style.width = "100%";
    lightbox.style.height = "100%";
    lightbox.style.background = "rgba(0,0,0,0.8)";
    lightbox.style.display = "flex";
    lightbox.style.alignItems = "center";
    lightbox.style.justifyContent = "center";
    lightbox.style.zIndex = "9999";
    lightbox.innerHTML = `<img src="${escapeHtmlAttr(src)}" class="lightbox-img" style="max-width:90%;max-height:90%;">`;
    lightbox.addEventListener("click", () => {
      document.body.removeChild(lightbox);
    });
    document.body.appendChild(lightbox);
  };

  // ---------- SCROLL HELPER ----------
  window.scrollCars = function (dir) {
    const grid = document.getElementById("carGrid");
    if (!grid) return;
    grid.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  // ---------- UI HOOKS ----------
  if (searchBtn) {
    searchBtn.addEventListener("click", applyFilters);
  }
  if (qInput) {
    qInput.addEventListener("keyup", (e) => { if (e.key === "Enter") applyFilters(); });
  }
  if (fuelSelect) fuelSelect.addEventListener("change", applyFilters);
  if (priceInput) priceInput.addEventListener("input", applyFilters);
  if (compareBtn) compareBtn.addEventListener("click", compareCars);

  // ---------- LOAD JSON ----------
  const jsonFiles = ["car.json"];
  Promise.all(jsonFiles.map(file => fetch(file).then(res => res.json())))
    .then(results => {
      RAW_JSON = results.flat().map(car => {
        const usd = parsePriceFromString(car["Cars Prices"] || car.price || car["Price"] || 0);
        const priceINR = usd * USD_TO_INR;

        return {
          id: ((car["Cars Names"] || car.name || "") + "-" + (car["Company Names"] || car.brand || "")).trim(),
          brand: car["Company Names"] || car.brand || "Unknown",
          model: car["Cars Names"] || car.name || "Unknown",
          fuel: car["Fuel Types"] || car.fuel || "Unknown",
          usd: usd,
          priceINR: priceINR,
          price: priceINR,
          safety: Number(car["Safety"] ?? car["safety"] ?? 0),
          mileage: car["CC/Battery Capacity"] ? parseInt(String(car["CC/Battery Capacity"]).replace(/[^0-9]/g, ""))/100 : (car.mileage || 15),
          performance: car["HorsePower"] ? parseInt(String(car["HorsePower"]).replace(/[^0-9]/g, "")) : (car.performance || 70),
          image: car.image || car.img || "https://via.placeholder.com/300x200?text=Car+Image",
          raw: car
        };
      });

      filteredCars = RAW_JSON.slice();
      renderCars(filteredCars);
      applyFilters();
    })
    .catch(err => {
      console.error("Error loading JSON files:", err);
      if (carGrid) carGrid.innerHTML = `<p style="color:#f00;text-align:center;margin-top:20px">Failed to load data</p>`;
    });

});

// ---------- USER CATALOG ----------
function getUserCars() {
  return JSON.parse(localStorage.getItem("userCars") || "[]");
}
function setUserCars(cars) {
  localStorage.setItem("userCars", JSON.stringify(cars));
}

const checkoutBtn = document.getElementById("checkoutBtn");
checkoutBtn?.addEventListener("click", () => {
  if (!picked || picked.length === 0) {
    alert("Please pick at least one car before checkout!");
    return;
  }
  localStorage.setItem("myCatalog", JSON.stringify(picked));
  window.location.href = "purchase.html";
});

// ---------- CHATBOT ----------
window.openChatbot = function () {
  document.getElementById("chatbotBox").style.display = "flex";
};
window.closeChatbot = function () {
  document.getElementById("chatbotBox").style.display = "none";
};
window.sendChat = function () {
  const input = document.getElementById("chatInput");
  const chatContent = document.getElementById("chatContent");
  const msg = input.value.trim().toLowerCase();
  if (!msg) return;

  const userMsg = document.createElement("div");
  userMsg.textContent = "You: " + msg;
  userMsg.style.margin = "6px 0";
  userMsg.style.fontWeight = "500";
  chatContent.appendChild(userMsg);

  let reply = "I can help you explore cars by fuel type, price, safety, and performance!";
  if (msg.includes("electric")) reply = "Electric cars are eco-friendly and cost-efficient. Check out our EV options!";
  else if (msg.includes("diesel")) reply = "Diesel cars are powerful and fuel-efficient on highways.";
  else if (msg.includes("petrol")) reply = "Petrol cars are affordable and good for city driving.";
  else if (msg.includes("budget") || msg.includes("cheap") || msg.includes("low price")) reply = "Set your budget filter in ₹ to explore the best options.";
  else if (msg.includes("mileage")) reply = "Mileage is key! Hybrid and Diesel cars usually offer better mileage.";
  else if (msg.includes("performance") || msg.includes("speed")) reply = "Performance cars give thrilling speed but can be pricey.";
  else if (msg.includes("safety")) reply = "Safety first! Look for cars with high safety ratings and airbags.";
  else if (msg.includes("best") || msg.includes("suggest")) reply = "Pick up to 3 cars and click Compare Now — I'll suggest the best option.";
  else if (msg.includes("good morning") || msg.includes("gm")) reply = "Good morning! Ready to explore some cars?";
  else if (msg.includes("good afternoon") || msg.includes("ga")) reply = "Good afternoon! Let's find your perfect car.";
  else if (msg.includes("good evening") || msg.includes("ge")) reply = "Good evening! Looking for a new car today?";
  else if (msg.includes("good night") || msg.includes("gn")) reply = "Good night! Don't forget to check out tomorrow's car deals.";
  else if (msg.includes("hello") || msg.includes("hi")) 
  reply = "Hey there! 👋 I’m your Car Assistant. What kind of car are you looking for today?";
else if (msg.includes("suv")) 
  reply = "SUVs are great for families and rough roads. Would you like to see compact or full-size SUVs?";
else if (msg.includes("sedan")) 
  reply = "Sedans are stylish and comfortable. Would you prefer petrol or diesel options?";
else if (msg.includes("hatchback")) 
  reply = "Hatchbacks are compact, easy to drive, and fuel-efficient — perfect for city use!";
else if (msg.includes("electric") || msg.includes("ev")) 
  reply = "Electric cars are eco-friendly and cost less to run. Want to see the latest EVs? ⚡";
else if (msg.includes("automatic")) 
  reply = "Automatic cars offer smooth driving, especially in traffic. Would you like to compare automatic options?";
else if (msg.includes("manual")) 
  reply = "Manual cars give better control and mileage. Shall I show you some manual options?";
else if (msg.includes("family") || msg.includes("kids")) 
  reply = "For families, SUVs or MPVs are ideal — spacious, safe, and comfortable.";
else if (msg.includes("luxury")) 
  reply = "Luxury cars offer premium comfort and performance. Would you like brands like BMW, Audi, or Mercedes?";
else if (msg.includes("sports") || msg.includes("supercar")) 
  reply = "Sports cars deliver unmatched speed and thrill! 🏎️ Want to explore top performance models?";
  else if (msg.includes("offroad") || msg.includes("4x4")) 
  reply = "Off-roaders like Thar, Jimny, and Fortuner are built for adventure! Want to see them? 🏔️";
else if (msg.includes("comfortable") || msg.includes("comfort")) 
  reply = "If comfort is your priority, look for cars with plush seats, rear AC vents, and smooth suspension.";
else if (msg.includes("city") || msg.includes("traffic")) 
  reply = "Compact and automatic cars are perfect for city driving — easy to park and fuel-efficient.";
else if (msg.includes("long drive") || msg.includes("highway")) 
  reply = "For long drives, choose cars with great mileage, safety, and comfortable seating.";
else if (msg.includes("hybrid")) 
  reply = "Hybrid cars balance petrol and electric power — great mileage and eco-friendly! 🌱";
else if (msg.includes("popular") || msg.includes("trending")) 
  reply = "Some trending cars right now are Tata Punch, Hyundai Creta, and Maruti Fronx.";
else if (msg.includes("small car") || msg.includes("compact")) 
  reply = "Compact cars like Swift, i10, and Tiago are great for beginners and daily use.";
else if (msg.includes("big car") || msg.includes("7 seater")) 
  reply = "Need space? 7-seater SUVs like Ertiga, Carens, and Safari are great choices for families.";
else if (msg.includes("diesel or petrol") || msg.includes("which is better")) 
  reply = "Diesel is better for long-distance driving, while petrol suits short city rides.";
else if (msg.includes("tata")) 
  reply = "Tata cars are known for safety and build quality. Nexon and Punch are top choices!";
else if (msg.includes("maruti") || msg.includes("suzuki")) 
  reply = "Maruti Suzuki cars are budget-friendly and low-maintenance — perfect for daily use.";
else if (msg.includes("hyundai")) 
  reply = "Hyundai cars have stylish design, smooth engines, and great features.";
else if (msg.includes("mahindra")) 
  reply = "Mahindra makes powerful and rugged SUVs like Scorpio, Thar, and XUV700.";
else if (msg.includes("toyota")) 
  reply = "Toyota cars are reliable and durable — great resale value too!";
else if (msg.includes("kia")) 
  reply = "Kia cars offer premium features and bold designs — check out the Seltos or Sonet!";
else if (msg.includes("honda")) 
  reply = "Honda cars are smooth, refined, and perfect for city comfort driving.";
else if (msg.includes("fastest") || msg.includes("top speed")) 
  reply = "The fastest cars in India include the BMW M8, Porsche 911, and Audi R8! 🏁";
else if (msg.includes("eco friendly") || msg.includes("green car")) 
  reply = "EVs and Hybrids are the best eco-friendly options. 🌿 Want to see the top-rated ones?";
else if (msg.includes("compare maruti and hyundai")) 
  reply = "Maruti offers better mileage and low cost, while Hyundai gives more features and premium feel.";
else if (msg.includes("insurance") || msg.includes("warranty")) 
  reply = "Always check insurance coverage and extended warranty — it can save you big costs later!";
else if (msg.includes("loan") || msg.includes("emi") || msg.includes("finance")) 
  reply = "Many brands offer easy EMI and low-interest car loans. Would you like tips on affordable financing?";
else if (msg.includes("color") || msg.includes("colour")) 
  reply = "Popular car colors include White, Grey, Red, and Blue — but it’s your personality that counts 😉";
else if (msg.includes("deal") || msg.includes("discount") || msg.includes("offer")) 
  reply = "There are great festive discounts on many models this month — don’t miss them! 🎉";
else if (msg.includes("maintenance")) 
  reply = "Maruti, Toyota, and Honda are known for low maintenance costs. Avoid luxury brands if budget is tight.";
else if (msg.includes("new user") || msg.includes("first car")) 
  reply = "Buying your first car? Go for something compact, safe, and budget-friendly — like Swift, i10, or Tiago.";
else if (msg.includes("help") || msg.includes("how to use")) 
  reply = "Type the car name or feature you’re looking for — like 'SUV under 10 lakh' or 'best mileage car'.";
else if (msg.includes("thank you") || msg.includes("thanks a lot")) 
  reply = "You're very welcome! 😊 Happy to help you find your perfect car.";
else if (msg.includes("developer") || msg.includes("who made you")) 
  reply = "I was built by an awesome developer for the AI Car Comparison Tool project! 🚗🤖";
else if (msg.includes("weather") || msg.includes("rain") || msg.includes("summer")) 
  reply = "In rainy or hot weather, cars with good AC and safety features make the drive better! 🌦️";
else if (msg.includes("car type") || msg.includes("types of cars")) 
  reply = "There are many types — Hatchback, Sedan, SUV, MPV, Coupe, Convertible, and EVs! Which one interests you?";
else if (msg.includes("old car") || msg.includes("used car") || msg.includes("second hand")) 
  reply = "Used cars can be a smart choice! Always check service history, mileage, and condition before buying.";


  const botMsg = document.createElement("div");
  botMsg.textContent = "AI Car Advisor: " + reply;
  botMsg.style.margin = "6px 0";
  botMsg.style.color = "#0077b6";
  chatContent.appendChild(botMsg);

  chatContent.scrollTop = chatContent.scrollHeight;
  input.value = "";
};

// ---------- MODAL / AUTH ----------
const modal = document.getElementById("authModal");
const authBtn = document.getElementById("authBtn");
const closeBtn = document.querySelector(".close");
const logoutBtn = document.getElementById("logoutBtn");
const myCatalogLinks = document.querySelectorAll(".myCatalogLink");

// Switch tabs
function switchTab(tab) {
  document.querySelectorAll(".tab-link").forEach(btn => btn.classList.remove("active"));
  document.querySelectorAll(".tab-content").forEach(tc => tc.classList.remove("active"));

  document.querySelector(`.tab-link[onclick="switchTab('${tab}')"]`).classList.add("active");
  document.getElementById(tab + "Form").classList.add("active");
}

// Register
function registerUser() {
  const user = document.getElementById("regUser").value.trim();
  const pass = document.getElementById("regPass").value.trim();

  if (user && pass) {
    localStorage.setItem("user_" + user, pass);
    alert("Registration successful! Please login.");
    switchTab("login");
  } else {
    alert("Enter username and password.");
  }
}

// Login
function loginUser() {
  const user = document.getElementById("loginUser").value.trim();
  const pass = document.getElementById("loginPass").value.trim();
  const storedPass = localStorage.getItem("user_" + user);

  if (storedPass && storedPass === pass) {
    localStorage.setItem("loggedInUser", user);
    alert("Login successful!");
    modal.style.display = "none";
    updateUI();
  } else {
    alert("Invalid username or password.");
  }
}

// Logout
logoutBtn.onclick = () => {
  localStorage.removeItem("loggedInUser");
  alert("Logged out!");
  updateUI();
};

// Update UI
function updateUI() {
  const loggedInUser = localStorage.getItem("loggedInUser");
  if (loggedInUser) {
    myCatalogLinks.forEach(link => link.style.display = "inline-block");
    logoutBtn.style.display = "inline-block";
    authBtn.style.display = "none";
  } else {
    myCatalogLinks.forEach(link => link.style.display = "none");
    logoutBtn.style.display = "none";
    authBtn.style.display = "inline-block";
  }
}

// ---------- LOGIN MODAL FIX ----------
updateUI(); // ensures correct state on load
authBtn.onclick = () => {
  if (!localStorage.getItem("loggedInUser")) {
    modal.style.display = "block";
  }
};
closeBtn.onclick = () => modal.style.display = "none";
window.onclick = (e) => { if (e.target === modal) modal.style.display = "none"; };
