(function () {
  const API_URL = "http://127.0.0.1:8000";
  const LOGIN_PAGE = "../login/login.html";

  const username = localStorage.getItem("username");
  if (!username || localStorage.getItem("role") !== "freelancer") {
    window.location.href = LOGIN_PAGE;
    return;
  }

  const userId = localStorage.getItem("user_id");
  const me = userId || username; 

  const $ = (id) => document.getElementById(id);
  const modal = $("modal");
  let projects = [];
  let filter = "opened";
  let action = null;
  let pending = new Set();      // project ids that have a pending dispute (GET /disputes)
  let pendingLoaded = false;

  $("nav-username").textContent = username;

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (v) => "$" + Number(v || 0).toLocaleString("en-US");

  const PRICES = "prices_" + username;
  const prices = () => JSON.parse(localStorage.getItem(PRICES) || "{}");
  function rememberPrice(id, value) {
    const all = prices();
    all[id] = value;
    localStorage.setItem(PRICES, JSON.stringify(all));
  }

  // Projects the user already complained about (backend does not change the project status)
  const DISPUTES = "disputes_" + username;
  const disputed = () => JSON.parse(localStorage.getItem(DISPUTES) || "[]");
  function rememberDispute(id) {
    const all = disputed();
    if (!all.includes(id)) all.push(id);
    localStorage.setItem(DISPUTES, JSON.stringify(all));
  }

  function show(el, text, color) {
    el.textContent = text;
    el.className = "text-sm " + (color || "text-red-600") + (text ? "" : " hidden");
  }

  async function api(path, body) {
    let options = { cache: "no-store" };
    if (body) {
      options = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    }
    let res;
    try {
      res = await fetch(API_URL + path, options);
    } catch (_) {
      throw new Error("Request failed. Check the backend terminal.");
    }
    if (res.status === 404 || res.status === 405) {
      throw new Error("The backend has no endpoint " + path + ". Check server.py.");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status === "error") {
      const d = data.detail || data.message;
      throw new Error(Array.isArray(d) ? d.map((x) => x.msg).join(" | ") : d || "Server error " + res.status);
    }
    return data;
  }

  const mine = (p) => p.freelancer_id === me || p.freelancer_id === username;
  // Money is locked (held by the platform) from the moment the client accepts you until the client approves the work
  const LOCKED = ["in_progress", "submitted", "disputed"];
  const underDispute = (p) => pending.has(p.id);
  const resolvedDispute = (p) => pendingLoaded && !pending.has(p.id) && disputed().includes(p.id) && p.status === "submitted";
  const isLocked = (p) => LOCKED.includes(p.status) && mine(p) && !resolvedDispute(p);
  const GROUPS = {
    opened: (p) => p.status === "opened" || (p.status === "applied" && mine(p)),
    assigned: (p) => p.status === "in_progress" && mine(p),
    completed: (p) => ["submitted", "disputed", "completed"].includes(p.status) && mine(p),
  };

  const BADGES = {
    opened: ["bg-emerald-100 text-emerald-700", "Open"],
    applied: ["bg-sky-100 text-sky-700", "Waiting for client"],
    in_progress: ["bg-indigo-100 text-indigo-700", "Assigned"],
    submitted: ["bg-amber-100 text-amber-700", "Submitted - payment pending"],
    disputed: ["bg-red-100 text-red-700", "Disputed - waiting for admin"],
    completed: ["bg-slate-200 text-slate-700", "Completed - paid"],
  };

  const button = (act, id, text, style) =>
    `<button type="button" data-action="${act}" data-id="${esc(id)}" class="px-3 py-2 rounded-lg text-sm disabled:opacity-60 ${style}">${text}</button>`;

  function card(p) {
    let [cls, label] = BADGES[p.status] || ["bg-slate-200 text-slate-700", esc(p.status)];
    if (underDispute(p)) [cls, label] = BADGES.disputed;
    const price = Number(p.budget) || prices()[p.id];
    let actions = "";
    if (p.status === "opened") actions += button("apply", p.id, "Apply", "bg-indigo-600 text-white");
    if (p.status === "in_progress") actions += button("submit", p.id, "Submit Work (link)", "bg-indigo-600 text-white");
    // Disputes are only allowed after the work was submitted (not while "assigned")
    if (p.status === "submitted" && mine(p)) {
      if (underDispute(p)) actions += `<p class="text-xs text-red-600 mt-2">Complaint sent. Waiting for the admin's decision.</p>`;
      else if (resolvedDispute(p)) actions += `<p class="text-xs text-slate-600 mt-2">The admin resolved this dispute. Check your balance.</p>`;
      else actions += `<div class="mt-2 flex flex-col">${button("dispute", p.id, "Open Dispute", "border border-red-300 text-red-600")}</div>`;
    }
    const link = /^https?:\/\//i.test(p.work_link || "")
      ? `<a href="${esc(p.work_link)}" target="_blank" rel="noopener noreferrer" class="text-indigo-600 underline">${esc(p.work_link)}</a>`
      : esc(p.work_link);

    return `
      <article class="card bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3">
        <span class="self-start px-2.5 py-1 rounded-full text-xs font-medium ${cls}">${label}</span>
        <h2 class="font-semibold text-lg">${esc(p.title)}</h2>
        <p class="text-slate-600 text-sm">${esc(p.description)}</p>
        <p class="text-sm"><strong>Conditions:</strong> ${esc(p.conditions)}</p>
        <p class="text-sm"><strong>Client:</strong> ${esc(p.client_id)}</p>
        <p class="text-sm"><strong>Price:</strong> ${price ? money(price) : "—"}</p>
        ${isLocked(p) ? `<p class="text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-3 py-2">🔒 <strong>Locked: ${money(price)}</strong> — held by the platform until the client approves your work.</p>` : ""}
        ${p.status === "completed" ? `<p class="text-sm bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg px-3 py-2">🔓 <strong>Unlocked: ${money(price)}</strong> — added to your balance.</p>` : ""}
        <p class="text-sm"><strong>Deadline:</strong> ${esc(p.deadline)}</p>
        ${p.work_link ? `<p class="text-sm"><strong>Your work:</strong> ${link}</p>` : ""}
        <div class="mt-auto flex flex-col">${actions}</div>
      </article>`;
  }

  function render() {
    Object.keys(GROUPS).forEach((k) => { $("count-" + k).textContent = projects.filter(GROUPS[k]).length; });
    document.querySelectorAll(".filter").forEach((b) => b.classList.toggle("active", b.dataset.filter === filter));
    const list = projects.filter(GROUPS[filter]);
    $("grid").innerHTML = list.map(card).join("");
    $("empty").classList.toggle("hidden", list.length > 0);
  }

  // Balance: GET /wallet/{user_id}
  async function loadBalance() {
    const err = $("balance-error");
    if (!userId) {
      $("balance").textContent = money(0);
      show(err, "user_id not found. Log out and log in again.");
      return;
    }
    try {
      const data = await api("/wallet/" + encodeURIComponent(userId));
      $("balance").textContent = money(data.amount);
      show(err, "");
    } catch (e) {
      console.error("wallet error:", e);
      show(err, "Balance error: " + e.message);
    }
  }

  async function load() {
    try {
      const d = await api("/disputes");
      pending = new Set((Array.isArray(d) ? d : []).map((x) => x.project_id));
      pendingLoaded = true;
    } catch (_) { /* keep the previous list */ }
    try {
      const data = await api("/get_projects");
      projects = Object.entries(data)
        .map(([id, p]) => ({ ...p, id }))
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      // each project keeps its own price (backend sets budget to 0 after payment)
      projects.filter(mine).forEach((p) => { if (Number(p.budget) > 0) rememberPrice(p.id, p.budget); });
      render();
    } catch (err) {
      show($("status"), err.message);
    }
    await loadBalance();
  }

  async function apply(project, btn) {
    btn.disabled = true;
    try {
      await load();
      const fresh = projects.find((p) => p.id === project.id);
      if (!fresh || fresh.status !== "opened") throw new Error("This project is no longer open.");
      await api("/demand_project", { project_id: fresh.id, freelancer_id: me });
      rememberPrice(fresh.id, fresh.budget);
      show($("status"), "Application sent. Wait for the client to accept.", "text-emerald-700");
      await load();
    } catch (err) {
      show($("status"), err.message);
      btn.disabled = false;
    }
  }

  function openForm(type, id) {
    action = { type, id };
    const isLink = type === "submit";
    $("modal-title").textContent = isLink ? "Submit your work (link)" : "Open a dispute";
    $("link-field").classList.toggle("hidden", !isLink);
    $("text-field").classList.toggle("hidden", isLink);
    $("modal-form").reset();
    show($("modal-error"), "");
    modal.showModal();
  }

  $("grid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const project = projects.find((p) => p.id === btn.dataset.id);
    if (!project) return;
    if (btn.dataset.action === "apply") return apply(project, btn);
    openForm(btn.dataset.action, project.id);
  });

  function normalizeLink(raw) {
    let value = String(raw || "").trim();
    if (!value) throw new Error("Please paste the link to your work.");
    if (/\s/.test(value)) throw new Error("The link must not contain spaces.");
    if (value.length > 2048) throw new Error("The link is too long.");
    if (/^[a-z]:[\\/]/i.test(value) || value.startsWith("\\\\") || /^file:/i.test(value)) {
      throw new Error("Computer files are not accepted. Upload your work online and paste its link.");
    }
    if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = "https://" + value;
    let url;
    try { url = new URL(value); } catch (_) { throw new Error("This is not a valid link."); }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("The link must start with http:// or https://");
    }
    if (!url.hostname.includes(".")) throw new Error("This is not a valid link.");
    return url.href;
  }

  function sendWork() {
    const workLink = normalizeLink($("modal-link").value);
    return api("/submit_project", { project_id: action.id, work_link: workLink });
  }

  async function sendDispute() {
    const description = $("modal-input").value.trim();
    if (!description) throw new Error("This field is required.");
    const res = await api("/create_dispute", { project_id: action.id, description });
    rememberDispute(action.id);
    return res;
  }

  $("modal-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("modal-send").disabled = true;
    show($("modal-error"), "Sending...", "text-slate-500");
    try {
      const isSubmit = action.type === "submit";
      await (isSubmit ? sendWork() : sendDispute());
      modal.close();
      if (isSubmit) filter = "completed";
      show($("status"), isSubmit ? "Work submitted successfully." : "Your complaint was sent to the admin.", "text-emerald-700");
      await load();
    } catch (err) {
      show($("modal-error"), err.message);
    } finally {
      $("modal-send").disabled = false;
    }
  });

  $("modal-cancel").addEventListener("click", () => modal.close());
  $("filters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    filter = btn.dataset.filter;
    show($("status"), "");
    render();
  });
  $("logout-btn").addEventListener("click", () => {
    localStorage.removeItem("username");
    localStorage.removeItem("role");
    localStorage.removeItem("user_id");
  });

  setInterval(load, 10000);
  load();
})();