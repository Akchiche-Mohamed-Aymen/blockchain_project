(function () {
  const API_URL = "http://127.0.0.1:8000";
  const LOGIN_PAGE = "../login/login.html";
  const MAX_SIZE = 50 * 1024 * 1024;

  const username = localStorage.getItem("username");
  if (!username || localStorage.getItem("role") !== "freelancer") {
    window.location.href = LOGIN_PAGE;
    return;
  }

  const $ = (id) => document.getElementById(id);
  const modal = $("modal");
  let projects = [];
  let filter = "opened";
  let action = null;

  $("nav-username").textContent = username;

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (v) => "$" + Number(v || 0).toLocaleString("en-US");

  // السعر يصبح 0 في الباكند بعد الموافقة، لذلك نحفظه هنا عند التقديم
  const PRICES = "prices_" + username;
  const prices = () => JSON.parse(localStorage.getItem(PRICES) || "{}");
  function rememberPrice(id, value) {
    const all = prices();
    all[id] = value;
    localStorage.setItem(PRICES, JSON.stringify(all));
  }

  function show(el, text, color) {
    el.textContent = text;
    el.className = "text-sm " + (color || "text-red-600") + (text ? "" : " hidden");
  }

  async function api(path, body) {
    let options = { cache: "no-store" };
    if (body instanceof Blob) {
      options = { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body };
    } else if (body) {
      options = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    }
    let res;
    try {
      res = await fetch(API_URL + path, options);
    } catch (_) {
      throw new Error("Request failed. Check the backend terminal.");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status === "error") {
      const d = data.detail || data.message;
      throw new Error(Array.isArray(d) ? d.map((x) => x.msg).join(" | ") : d || "Server error " + res.status);
    }
    return data;
  }

  const mine = (p) => p.freelancer_id === username;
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
    const [cls, label] = BADGES[p.status];
    const price = Number(p.budget) || prices()[p.id];
    let actions = "";
    if (p.status === "opened") actions = button("apply", p.id, "Apply", "bg-indigo-600 text-white");
    if (p.status === "in_progress") actions = button("submit", p.id, "Submit Work", "bg-indigo-600 text-white");
    if (p.status === "submitted") actions = button("complain", p.id, "Complain to Admin", "border border-red-300 text-red-600");
    const link = /^https?:\/\//i.test(p.work_link || "")
      ? `<a href="${esc(p.work_link)}" class="text-indigo-600 underline">${esc(p.work_file || p.work_link)}</a>`
      : esc(p.work_link);

    return `
      <article class="card bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3">
        <span class="self-start px-2.5 py-1 rounded-full text-xs font-medium ${cls}">${label}</span>
        <h2 class="font-semibold text-lg">${esc(p.title)}</h2>
        <p class="text-slate-600 text-sm">${esc(p.description)}</p>
        <p class="text-sm"><strong>Conditions:</strong> ${esc(p.conditions)}</p>
        <p class="text-sm"><strong>Client:</strong> ${esc(p.client_id)}</p>
        <p class="text-sm"><strong>Price:</strong> ${price ? money(price) : "Held by the platform"}</p>
        <p class="text-sm"><strong>Deadline:</strong> ${esc(p.deadline)}</p>
        ${p.work_link ? `<p class="text-sm break-all"><strong>Your work:</strong> ${link}</p>` : ""}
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

  async function load() {
    try {
      const data = await api("/get_projects");
      projects = Object.entries(data)
        .map(([id, p]) => ({ ...p, id }))
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      render();
    } catch (err) {
      show($("status"), err.message);
    }
    try {
      const data = await api("/balance/" + encodeURIComponent(username));
      $("balance").textContent = money(data.amount);
    } catch (_) {
      $("balance").textContent = "—";
    }
  }

  async function apply(project, btn) {
    btn.disabled = true;
    try {
      await load(); // نتأكد أن المشروع ما زال مفتوحاً حتى لا نمسح طلب غيرنا
      const fresh = projects.find((p) => p.id === project.id);
      if (!fresh || fresh.status !== "opened") throw new Error("This project is no longer open.");
      await api("/demand_project", { project_id: fresh.id, freelancer_id: username });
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
    const isFile = type === "submit";
    $("modal-title").textContent = isFile ? "Submit your work" : "Complaint to the admin";
    $("file-field").classList.toggle("hidden", !isFile);
    $("text-field").classList.toggle("hidden", isFile);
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

  function sendWork() {
    const file = $("modal-file").files[0];
    if (!file) throw new Error("Please choose a file.");
    if (file.size === 0) throw new Error("The file is empty.");
    if (file.size > MAX_SIZE) throw new Error("The file is larger than 50 MB.");
    const query = new URLSearchParams({ project_id: action.id, freelancer_id: username, filename: file.name });
    return api("/submit_file?" + query, file);
  }

  function sendComplaint() {
    const message = $("modal-input").value.trim();
    if (!message) throw new Error("This field is required.");
    return api("/complaint", { project_id: action.id, freelancer_id: username, message });
  }

  $("modal-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("modal-send").disabled = true;
    show($("modal-error"), "Sending...", "text-slate-500");
    try {
      await (action.type === "submit" ? sendWork() : sendComplaint());
      modal.close();
      filter = "completed";
      show($("status"), "Sent successfully.", "text-emerald-700");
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
  });

  setInterval(load, 10000);
  load();
})();