(function () {
  const API_URL = "http://127.0.0.1:8000";
  const LOGIN_PAGE = "../login/login.html";

  const username = localStorage.getItem("username");
  const role = localStorage.getItem("role");
  if (!username || role !== "client") {
    window.location.href = LOGIN_PAGE;
    return;
  }

  const $ = (id) => document.getElementById(id);
  const addModal = $("add-project-modal");
  const detailModal = $("detail-modal");
  const disputeModal = $("dispute-modal");
  const form = $("add-project-form");
  let projects = {};
  let disputeProjectId = null;

  $("nav-username").textContent = username;
  $("nav-avatar").textContent = username.charAt(0).toUpperCase();

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const BADGES = {
    opened:      ["bg-emerald-100 text-emerald-700", "Open"],
    applied:     ["bg-sky-100 text-sky-700", "Has Applicant"],
    in_progress: ["bg-indigo-100 text-indigo-700", "In Progress"],
    submitted:   ["bg-amber-100 text-amber-700", "Submitted"],
    completed:   ["bg-slate-100 text-slate-600", "Completed"],
    disputed:    ["bg-red-100 text-red-700", "Disputed"],
  };
  const badge = (status) => {
    const [cls, text] = BADGES[status] || ["bg-slate-100 text-slate-600", esc(status)];
    return `<span class="px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${cls}">${text}</span>`;
  };
  const money = (v) => "$" + Number(v || 0).toLocaleString("en-US");
  const DISPUTES = "disputes_" + username;
  const disputed = () => JSON.parse(localStorage.getItem(DISPUTES) || "[]");
  function rememberDispute(id) {
    const all = disputed();
    if (!all.includes(id)) all.push(id);
    localStorage.setItem(DISPUTES, JSON.stringify(all));
  }
  const isLocked = (p) => ["in_progress", "submitted", "disputed"].includes(p.status);
  const PRICES = "prices_client_" + username;
  const prices = () => JSON.parse(localStorage.getItem(PRICES) || "{}");
  const priceOf = (id, p) => Number(p.budget) || prices()[id] || 0;
  function rememberPrices(entries) {
    const all = prices();
    entries.forEach(([id, p]) => { if (Number(p.budget) > 0) all[id] = Number(p.budget); });
    localStorage.setItem(PRICES, JSON.stringify(all));
  }
  const lockedNote = (id, p) => {
    if (isLocked(p)) return `<p class="text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-3 py-2">🔒 <strong>Locked: ${money(priceOf(id, p))}</strong> — held until you approve the work.</p>`;
    if (p.status === "completed") return `<p class="text-sm bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg px-3 py-2">🔓 <strong>Unlocked: ${money(priceOf(id, p))}</strong> — paid to the freelancer.</p>`;
    return "";
  };
  const canDispute = (p) => p.status === "in_progress" || p.status === "submitted";

  function setText(el, message) {
    el.textContent = message;
    el.classList.toggle("hidden", !message);
  }

  async function api(path, body) {
    const options = body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : { cache: "no-store" };
    let res;
    try {
      res = await fetch(API_URL + path, options);
    } catch (_) {
      throw new Error("Request failed. The server is down or returned an internal error. Check the backend terminal.");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status === "error") {
      const d = data.detail || data.message;
      throw new Error(Array.isArray(d) ? d.map((x) => x.msg).join(" | ") : d || "Server error " + res.status);
    }
    return data;
  }

  async function loadProjects() {
    try {
      const all = await api("/get_projects");
      const mine = Object.entries(all)
        .filter(([, p]) => p.client_id === username)
        .sort(([, a], [, b]) => String(b.created_at).localeCompare(String(a.created_at)));
      rememberPrices(mine);
      projects = Object.fromEntries(mine);
      render(mine);
      setText($("list-status"), "");
    } catch (err) {
      setText($("list-status"), err.message);
    }
  }

  function disputeButton(id, p, extra) {
    if (!canDispute(p)) return "";
    if (disputed().includes(id)) {
      return `<p class="text-xs text-red-600 ${extra || ""}">Complaint sent to the admin.</p>`;
    }
    return `<button data-dispute="${esc(id)}" class="px-3 py-2 rounded-lg border border-red-300 text-red-600 text-sm ${extra || ""}">Open Dispute</button>`;
  }

  function render(list) {
    const count = (...statuses) => list.filter(([, p]) => statuses.includes(p.status)).length;
    $("stat-total").textContent = list.length;
    $("stat-open").textContent = count("opened", "applied");
    $("stat-applicants").textContent = count("applied");
    $("empty-state").classList.toggle("hidden", list.length > 0);

    $("projects-grid").innerHTML = list.map(([id, p]) => `
      <article class="project-card bg-white border border-slate-200 rounded-2xl p-6 flex flex-col gap-4">
        <header class="flex items-start justify-between gap-2">
          <h2 class="font-semibold text-lg">${esc(p.title)}</h2>
          ${badge(p.status)}
        </header>
        <p class="text-slate-500 line-clamp-2">${esc(p.description)}</p>
        <div class="flex justify-between text-sm">
          <span class="font-semibold">${money(priceOf(id, p))}</span>
          <span class="text-slate-500">${esc(p.deadline)}</span>
        </div>
        ${lockedNote(id, p)}
        ${p.freelancer_id ? `<p class="text-sm bg-slate-100 rounded-lg px-3 py-2 break-all">
          ${p.status === "applied" ? "Applicant" : "Assigned to"}: <strong>${esc(p.freelancer_id)}</strong></p>` : ""}
        ${p.status === "submitted" && p.work_link ? `<p class="text-sm break-all"><strong>Work:</strong> ${workLink(p.work_link)}</p>` : ""}
        <footer class="grid grid-cols-2 gap-2 pt-4 border-t border-slate-200 mt-auto">
          <button data-action="details" data-id="${esc(id)}" class="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm">View Details</button>
          <button data-action="applicants" data-id="${esc(id)}" class="px-3 py-2 rounded-lg border border-slate-300 text-sm">Applicants (${p.status === "applied" ? 1 : 0})</button>
          ${p.status === "submitted" ? `<button data-accept="${esc(id)}" class="col-span-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm disabled:opacity-60">Accept Work &amp; Pay</button>` : ""}
          ${disputeButton(id, p, "col-span-2")}
        </footer>
      </article>`).join("");
  }

  function workLink(link) {
    return /^https?:\/\//i.test(link || "")
      ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="text-indigo-600 underline">${esc(link)}</a>`
      : esc(link);
  }

  function openModal(title, html) {
    $("detail-title").textContent = title;
    $("detail-body").innerHTML = html;
    setText($("detail-error"), "");
    detailModal.showModal();
  }

  function showDetails(id, p) {
    openModal(p.title, `
      <div>${badge(p.status)}</div>
      <p>${esc(p.description)}</p>
      <p><strong>Conditions:</strong> ${esc(p.conditions)}</p>
      <p><strong>Budget:</strong> ${money(priceOf(id, p))}</p>
      ${lockedNote(id, p)}
      <p><strong>Deadline:</strong> ${esc(p.deadline)}</p>
      <p><strong>Freelancer:</strong> ${esc(p.freelancer_id || "—")}</p>
      ${p.work_link ? `<p><strong>Submitted work:</strong> ${workLink(p.work_link)}</p>` : ""}
      <p class="break-all"><strong>Project ID:</strong> ${esc(id)}</p>
      ${canDispute(p) ? `<div class="flex flex-col">${disputeButton(id, p)}</div>` : ""}`);
  }

  function showApplicants(id, p) {
    let html = `<p class="text-slate-500">No applicants yet.</p>`;
    if (p.freelancer_id) {
      html = `
        <div class="flex items-center justify-between gap-3 border border-slate-200 rounded-lg px-3 py-2">
          <strong class="break-all">${esc(p.freelancer_id)}</strong>
          ${p.status === "applied"
            ? `<button data-assign="${esc(id)}" class="px-3 py-1.5 rounded-lg bg-indigo-600 text-white disabled:opacity-60">Accept</button>`
            : `<span class="text-indigo-600">Assigned</span>`}
        </div>`;
    }
    openModal("Applicants — " + p.title, html);
  }

  function openDispute(id) {
    const p = projects[id];
    if (!p) return;
    disputeProjectId = id;
    $("dispute-project").textContent = p.title;
    $("dispute-form").reset();
    setText($("dispute-error"), "");
    detailModal.close();
    disputeModal.showModal();
  }

  $("projects-grid").addEventListener("click", async (e) => {
    const dBtn = e.target.closest("[data-dispute]");
    if (dBtn) return openDispute(dBtn.dataset.dispute);

    const aBtn = e.target.closest("[data-accept]");
    if (aBtn) {
      aBtn.disabled = true;
      try {
        await api("/accept_project", { project_id: aBtn.dataset.accept });
        await loadProjects();
      } catch (err) {
        setText($("list-status"), err.message);
        aBtn.disabled = false;
      }
      return;
    }

    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    if (!projects[id]) return;
    (btn.dataset.action === "details" ? showDetails : showApplicants)(id, projects[id]);
  });

  $("detail-body").addEventListener("click", async (e) => {
    const dBtn = e.target.closest("[data-dispute]");
    if (dBtn) return openDispute(dBtn.dataset.dispute);

    const btn = e.target.closest("[data-assign]");
    if (!btn) return;
    const id = btn.dataset.assign;
    const freelancerId = projects[id] && projects[id].freelancer_id;
    if (!freelancerId) return;
    btn.disabled = true;
    try {
      await api("/assign_project", { project_id: id, freelancer_id: freelancerId });
      detailModal.close();
      await loadProjects();
    } catch (err) {
      setText($("detail-error"), err.message);
      btn.disabled = false;
    }
  });

  // Backend POST /create_dispute: { project_id, description }
  $("dispute-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const description = $("dispute-text").value.trim();
    if (!description) return setText($("dispute-error"), "This field is required.");
    $("dispute-send").disabled = true;
    try {
      await api("/create_dispute", { project_id: disputeProjectId, description });
      rememberDispute(disputeProjectId);
      disputeModal.close();
      setText($("list-status"), "Your complaint was sent to the admin.");
      await loadProjects();
    } catch (err) {
      setText($("dispute-error"), err.message);
    } finally {
      $("dispute-send").disabled = false;
    }
  });
  $("dispute-cancel").addEventListener("click", () => disputeModal.close());

  $("open-add-project-btn").addEventListener("click", () => {
    setText($("form-error"), "");
    addModal.showModal();
  });
  $("cancel-modal-btn").addEventListener("click", () => addModal.close());
  $("detail-close").addEventListener("click", () => detailModal.close());

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("submit-project-btn");
    btn.disabled = true;
    try {
      await api("/add_project", {
        client_id: username,
        title: $("project-title").value.trim(),
        description: $("project-description").value.trim(),
        conditions: $("project-conditions").value.trim(),
        budget: Number($("project-budget").value),
        deadline: $("project-deadline").value,
      });
      form.reset();
      addModal.close();
      await loadProjects();
    } catch (err) {
      setText($("form-error"), err.message);
    } finally {
      btn.disabled = false;
    }
  });

  $("logout-btn").addEventListener("click", () => {
    localStorage.removeItem("username");
    localStorage.removeItem("role");
    localStorage.removeItem("user_id");
  });

  $("refresh-btn").addEventListener("click", loadProjects);
  loadProjects();
  setInterval(loadProjects, 10000);
})();