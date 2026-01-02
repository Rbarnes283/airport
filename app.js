/* SkyWings app.js - Modern UI interactions (no frameworks) */

(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ---------- Footer year ----------
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // ---------- Theme ----------
  const themeToggle = $("#themeToggle");
  const savedTheme = localStorage.getItem("sw_theme");
  if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);

  function syncThemeIcon() {
    const theme = document.documentElement.getAttribute("data-theme");
    if (!themeToggle) return;
    const iconSpan = $(".icon", themeToggle);
    if (!iconSpan) return;
    iconSpan.textContent = theme === "light" ? "🌙" : "☀";
  }
  syncThemeIcon();

  themeToggle?.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "light" ? "" : "light";
    if (next) document.documentElement.setAttribute("data-theme", next);
    else document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("sw_theme", next || "");
    syncThemeIcon();
  });

  // ---------- Mobile menu ----------
  const burger = $("#burger");
  const mobileMenu = $("#mobileMenu");

  burger?.addEventListener("click", () => {
    const expanded = burger.getAttribute("aria-expanded") === "true";
    burger.setAttribute("aria-expanded", String(!expanded));
    if (!mobileMenu) return;
    mobileMenu.hidden = expanded;
  });

  // ---------- Booking tabs (home only, cosmetic) ----------
  const tabs = $$(".tab");
  tabs.forEach((t) => {
    t.addEventListener("click", () => {
      tabs.forEach((x) => x.classList.remove("is-active"));
      t.classList.add("is-active");
    });
  });

  // ---------- Stepper ----------
  $$("[data-stepper]").forEach((stepper) => {
    const input = $("input", stepper);
    if (!input) return;

    function clampPassengers(n) {
      if (Number.isNaN(n)) return 1;
      return Math.max(1, Math.min(9, n));
    }

    $$(".stepper-btn", stepper).forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = Number(btn.getAttribute("data-step") || 0);
        const current = clampPassengers(parseInt(input.value || "1", 10));
        input.value = String(clampPassengers(current + step));
      });
    });

    input.addEventListener("input", () => {
      const n = clampPassengers(parseInt(input.value || "1", 10));
      input.value = String(n);
    });
  });

  // ---------- Trip type: hide/show return ----------
  const tripType = $("#tripType");
  const returnField = $("#returnField");

  function syncTripType() {
    if (!tripType || !returnField) return;
    const isOneWay = tripType.value === "oneway";
    returnField.style.display = isOneWay ? "none" : "";
  }
  tripType?.addEventListener("change", syncTripType);
  syncTripType();

  // ---------- Swap origin/destination ----------
  const swapBtn = $("#swapBtn");
  swapBtn?.addEventListener("click", () => {
    const from = $("#from");
    const to = $("#to");
    if (!from || !to) return;
    const tmp = from.value;
    from.value = to.value;
    to.value = tmp;
  });

  // ---------- Default date values ----------
  function setDefaultDates() {
    const depart = $("#depart");
    const ret = $("#returnDate");
    if (!depart) return;

    const today = new Date();
    const plus7 = new Date(today);
    plus7.setDate(today.getDate() + 7);
    const plus14 = new Date(today);
    plus14.setDate(today.getDate() + 14);

    const fmt = (d) => d.toISOString().slice(0, 10);

    if (!depart.value) depart.value = fmt(plus7);
    if (ret && !ret.value) ret.value = fmt(plus14);

    // ensure return >= depart
    depart.addEventListener("change", () => {
      if (!ret) return;
      if (ret.value && ret.value < depart.value) ret.value = depart.value;
    });
  }
  setDefaultDates();

  // ---------- Modal helpers ----------
  const modal = $("#resultsModal");
  const resultsBody = $("#resultsBody");

  function openModal(html) {
    if (!modal || !resultsBody) return;
    resultsBody.innerHTML = html;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  modal?.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.getAttribute("data-close") === "true") closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  // ---------- Booking form submit (home + flights) ----------
  const bookingForm = $("#bookingForm");

  function normalizeAirport(s) {
    return (s || "").trim().toUpperCase();
  }

  function saveRecentSearch(payload) {
    const key = "sw_recent";
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    list.unshift({ ...payload, ts: Date.now() });

    // remove duplicates
    const unique = [];
    const seen = new Set();
    for (const item of list) {
      const id = `${item.from}-${item.to}-${item.depart}-${item.return || ""}-${item.tripType}-${item.passengers}`;
      if (seen.has(id)) continue;
      seen.add(id);
      unique.push(item);
      if (unique.length >= 5) break;
    }

    localStorage.setItem(key, JSON.stringify(unique));
  }

  function renderRecentSearches() {
    const box = $("#recentSearches");
    if (!box) return;

    const key = "sw_recent";
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    if (!list.length) {
      box.innerHTML = `<div class="item">No recent searches yet. Try a search!</div>`;
      return;
    }

    box.innerHTML = list
      .map((x) => {
        const date = new Date(x.ts).toLocaleString();
        return `
          <div class="item">
            <div><strong>${x.from}</strong> → <strong>${x.to}</strong></div>
            <div>${x.tripType === "oneway" ? "One-way" : "Round trip"} • ${x.passengers} pax</div>
            <div>${x.depart}${x.tripType === "oneway" ? "" : ` → ${x.return}`}</div>
            <div style="margin-top:6px; font-size:12px; opacity:.9">Saved: ${date}</div>
          </div>
        `;
      })
      .join("");
  }
  renderRecentSearches();

  bookingForm?.addEventListener("submit", (e) => {
    e.preventDefault();

    const from = normalizeAirport($("#from")?.value);
    const to = normalizeAirport($("#to")?.value);
    const depart = $("#depart")?.value || "";
    const ret = $("#returnDate")?.value || "";
    const passengers = parseInt($("#passengers")?.value || "1", 10) || 1;
    const trip = $("#tripType")?.value || "roundtrip";
    const promo = ($("#promo")?.value || "").trim();

    if (!from || !to) {
      openModal(`<p>Please enter both <strong>From</strong> and <strong>To</strong>.</p>`);
      return;
    }
    if (from === to) {
      openModal(`<p><strong>From</strong> and <strong>To</strong> can’t be the same.</p>`);
      return;
    }
    if (!depart) {
      openModal(`<p>Please select a <strong>Depart</strong> date.</p>`);
      return;
    }
    if (trip !== "oneway" && (!ret || ret < depart)) {
      openModal(`<p>Please select a valid <strong>Return</strong> date (same day or after depart).</p>`);
      return;
    }

    const payload = {
      from,
      to,
      depart,
      return: trip === "oneway" ? "" : ret,
      tripType: trip,
      passengers
    };
    saveRecentSearch(payload);
    renderRecentSearches();

    // Demo “result pricing”
    const base = 49 + Math.floor(Math.random() * 110);
    const mult = passengers;
    const tripMult = trip === "oneway" ? 1 : 1.85;
    const promoDiscount = promo ? 0.9 : 1;
    const est = Math.round(base * mult * tripMult * promoDiscount);

    openModal(`
      <p><strong>${from}</strong> → <strong>${to}</strong></p>
      <p>${trip === "oneway" ? "One-way" : "Round trip"} • ${passengers} passenger(s)</p>
      <p>Dates: <strong>${depart}</strong>${trip === "oneway" ? "" : ` to <strong>${ret}</strong>`}</p>
      <p>Estimated demo total: <strong>$${est}</strong> ${promo ? `(promo applied)` : ""}</p>
      <hr class="divider" />
      <p>This is a front-end portfolio demo. Next step is wiring a real flights API + auth + payment.</p>
    `);
  });

  // ---------- Deals page rendering ----------
  const dealsGrid = $("#dealsGrid");

  const DEALS = [
    { from: "MDW", to: "LGA", price: 59, tag: "Popular", note: "One-way • Limited seats" },
    { from: "HOU", to: "LAS", price: 69, tag: "Hot", note: "One-way • Weekend routes" },
    { from: "DAL", to: "DEN", price: 79, tag: "Member", note: "Sign-in bonus pricing" },
    { from: "AUS", to: "PHX", price: 89, tag: "Bundle", note: "Save with hotel add-on" },
    { from: "MSY", to: "MCO", price: 99, tag: "Popular", note: "One-way • Peak dates" },
    { from: "SAT", to: "LAX", price: 119, tag: "Hot", note: "One-way • Limited routes" }
  ];

  function dealCard(d) {
    const tagClass =
      d.tag === "Bundle" ? "tag tag-warn" :
      d.tag === "Member" ? "tag tag-outline" :
      "tag";
    return `
      <article class="deal card">
        <div class="deal-top">
          <span class="${tagClass}">${d.tag}</span>
          <span class="price">from <strong>$${d.price}</strong></span>
        </div>
        <h3>${d.from} → ${d.to}</h3>
        <p>${d.note}</p>
        <div class="deal-meta">
          <span>Book online</span><span>•</span><span>Demo UI</span>
        </div>
      </article>
    `;
  }

  function renderDeals(list) {
    if (!dealsGrid) return;
    dealsGrid.innerHTML = list.map(dealCard).join("");
  }
  if (dealsGrid) renderDeals(DEALS);

  $("#dealFilterBtn")?.addEventListener("click", () => {
    const f = normalizeAirport($("#dealFrom")?.value);
    const t = normalizeAirport($("#dealTo")?.value);
    const p = parseInt($("#dealPrice")?.value || "", 10);

    let filtered = [...DEALS];
    if (f) filtered = filtered.filter((d) => d.from.includes(f));
    if (t) filtered = filtered.filter((d) => d.to.includes(t));
    if (!Number.isNaN(p)) filtered = filtered.filter((d) => d.price <= p);

    renderDeals(filtered.length ? filtered : []);
    if (!filtered.length) {
      openModal(`<p>No deals match your filters. Try a higher max price.</p>`);
    }
  });

  // ---------- Check-in demo ----------
  const checkinForm = $("#checkinForm");
  const boardingPass = $("#boardingPass");

  function randomSeat() {
    const rows = 6 + Math.floor(Math.random() * 22);
    const seats = ["A", "B", "C", "D", "E", "F"];
    return `${rows}${seats[Math.floor(Math.random() * seats.length)]}`;
  }

  checkinForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const conf = ($("#conf")?.value || "").trim().toUpperCase();
    const first = ($("#firstName")?.value || "").trim();
    const last = ($("#lastName")?.value || "").trim();

    if (conf.length < 4 || !first || !last) {
      openModal(`<p>Please enter a valid confirmation code and your name.</p>`);
      return;
    }

    const gate = "G" + (1 + Math.floor(Math.random() * 30));
    const seat = randomSeat();
    const group = "B" + (1 + Math.floor(Math.random() * 12));
    const dep = new Date(Date.now() + 1000 * 60 * 60 * 24).toLocaleString();

    if (boardingPass) {
      boardingPass.classList.remove("empty");
      boardingPass.innerHTML = `
        <div class="bp">
          <div class="bp-head">
            <div>
              <div style="font-weight:900; font-size:18px">${first} ${last}</div>
              <div style="color:var(--muted); font-weight:700">SkyWings Check-in (demo)</div>
            </div>
            <div class="bp-code">${conf}</div>
          </div>
          <div class="bp-grid">
            <div><span>Seat</span><br/><strong>${seat}</strong></div>
            <div><span>Boarding</span><br/><strong>${group}</strong></div>
            <div><span>Gate</span><br/><strong>${gate}</strong></div>
            <div><span>Departure</span><br/><strong>${dep}</strong></div>
          </div>
        </div>
      `;
    }
  });

  // ---------- Newsletter demo ----------
  $("#newsletterForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = ($("#email")?.value || "").trim();
    openModal(`<p>Subscribed <strong>${email}</strong> (demo). You can connect this to EmailJS or a Node API later.</p>`);
    e.target.reset();
  });

  // ---------- Contact demo ----------
  $("#contactForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const hint = $("#contactHint");
    if (hint) hint.textContent = "Message sent (demo). Connect to a backend later.";
    e.target.reset();
  });
})();
