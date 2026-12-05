(function () {
  const API_URL = "http://127.0.0.1:8000";
  const LOGIN_PAGE = "../login/login.html";

  // ===== ADMIN: put the admin username here =====
  // Register this username (role: client) with the password you want, then log in
  // from the normal login page: this dashboard will show the admin view instead.
  const ADMIN_USERNAME = "Aymenn";
  // ==============================================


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
  let pending = new Set();      // project ids that have a pending dispute (GET /disputes)
  let pendingLoaded = false;
  let names = {};               // user_id -> username (cache)

  $("nav-username").textContent = username;
  $("nav-avatar").textContent = username.charAt(0).toUpperCase();

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Shows the username of a user id (falls back to the raw value if unknown)
  const nameOf = (id) => (id ? names[id] || id : "—");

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
    if (resolvedDispute(id, p)) return `<p class="text-sm bg-slate-100 border border-slate-200 text-slate-700 rounded-lg px-3 py-2">⚖️ The admin resolved the dispute on this project.</p>`;
    if (isLocked(p)) return `<p class="text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-3 py-2">🔒 <strong>Locked: ${money(priceOf(id, p))}</strong> — held until you approve the work.</p>`;
    if (p.status === "completed") return `<p class="text-sm bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg px-3 py-2">🔓 <strong>Unlocked: ${money(priceOf(id, p))}</strong> — paid to the freelancer.</p>`;
    return "";
  };
  // Disputes are only allowed after the work was submitted (not while "in progress")
  const canDispute = (p) => p.status === "submitted";
  const underDispute = (id) => pending.has(id);
  const resolvedDispute = (id, p) => pendingLoaded && !pending.has(id) && disputed().includes(id) && p.status === "submitted";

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

  // GET /user/{user_id} -> { username }.
  // A found name is cached; a failure is NOT cached, so it is retried on the next refresh
  // (for example after the backend was restarted with the new /user endpoint).
  async function loadNames(ids) {
    const missing = [...new Set(ids.filter((id) => id && !(id in names)))];
    await Promise.all(missing.map(async (id) => {
      try {
        const d = await api("/user/" + encodeURIComponent(id));
        if (d.username) names[id] = d.username;
      } catch (err) {
        console.warn("Could not load the username for", id, "-", err.message);
      }
    }));
  }

  async function loadProjects() {
    try {
      const d = await api("/disputes");
      pending = new Set((Array.isArray(d) ? d : []).map((x) => x.project_id));
      pendingLoaded = true;
    } catch (_) { /* keep the previous list */ }
    try {
      const all = await api("/get_projects");
      const mine = Object.entries(all)
        .filter(([, p]) => p.client_id === username)
        .sort(([, a], [, b]) => String(b.created_at).localeCompare(String(a.created_at)));
      rememberPrices(mine);
      await loadNames(mine.map(([, p]) => p.freelancer_id));
      projects = Object.fromEntries(mine);
      render(mine);
      setText($("list-status"), "");
    } catch (err) {
      setText($("list-status"), err.message);
    }
  }

  function disputeButton(id, p, extra) {
    if (!canDispute(p)) return "";
    if (underDispute(id)) return `<p class="text-xs text-red-600 ${extra || ""}">Complaint sent. Waiting for the admin's decision.</p>`;
    if (resolvedDispute(id, p)) return `<p class="text-xs text-slate-600 ${extra || ""}">The admin resolved this dispute.</p>`;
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
          ${badge(underDispute(id) ? "disputed" : p.status)}
        </header>
        <p class="text-slate-500 line-clamp-2">${esc(p.description)}</p>
        <div class="flex justify-between text-sm">
          <span class="font-semibold">${money(priceOf(id, p))}</span>
          <span class="text-slate-500">${esc(p.deadline)}</span>
        </div>
        ${lockedNote(id, p)}
        ${p.freelancer_id ? `<p class="text-sm bg-slate-100 rounded-lg px-3 py-2 break-all">
          ${p.status === "applied" ? "Applicant" : "Assigned to"}: <strong>${esc(nameOf(p.freelancer_id))}</strong></p>` : ""}
        ${p.status === "submitted" && p.work_link ? `<p class="text-sm break-all"><strong>Work:</strong> ${workLink(p.work_link)}</p>` : ""}
        <footer class="grid grid-cols-2 gap-2 pt-4 border-t border-slate-200 mt-auto">
          <button data-action="details" data-id="${esc(id)}" class="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm">View Details</button>
          <button data-action="applicants" data-id="${esc(id)}" class="px-3 py-2 rounded-lg border border-slate-300 text-sm">Applicants (${p.status === "applied" ? 1 : 0})</button>
          ${p.status === "submitted" && !underDispute(id) && !resolvedDispute(id, p) ? `<button data-accept="${esc(id)}" class="col-span-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm disabled:opacity-60">Accept Work &amp; Pay</button>` : ""}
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
      <div>${badge(underDispute(id) ? "disputed" : p.status)}</div>
      <p>${esc(p.description)}</p>
      <p><strong>Conditions:</strong> ${esc(p.conditions)}</p>
      <p><strong>Budget:</strong> ${money(priceOf(id, p))}</p>
      ${lockedNote(id, p)}
      <p><strong>Deadline:</strong> ${esc(p.deadline)}</p>
      <p><strong>Freelancer:</strong> ${esc(nameOf(p.freelancer_id))}</p>
      ${p.work_link ? `<p><strong>Submitted work:</strong> ${workLink(p.work_link)}</p>` : ""}
      <p class="break-all"><strong>Project ID:</strong> ${esc(id)}</p>
      ${canDispute(p) ? `<div class="flex flex-col">${disputeButton(id, p)}</div>` : ""}`);
  }

  function showApplicants(id, p) {
    let html = `<p class="text-slate-500">No applicants yet.</p>`;
    if (p.freelancer_id) {
      html = `
        <div class="flex items-center justify-between gap-3 border border-slate-200 rounded-lg px-3 py-2">
          <strong class="break-all">${esc(nameOf(p.freelancer_id))}</strong>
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
        const id = String(aBtn.dataset.accept || "").trim();
        if (!id) throw new Error("Project ID is missing.");

        const fresh = await api("/get_projects");
        const project = fresh[id];
        if (!project) throw new Error("This project no longer exists.");
        if (project.status !== "submitted") {
          throw new Error("This project is no longer waiting for acceptance.");
        }
        if (underDispute(id)) {
          throw new Error("This project is under dispute and cannot be accepted.");
        }

        await api("/accept_project", { project_id: id });
        await loadProjects();
        const updated = await api("/get_projects");
        if (updated[id] && updated[id].status !== "completed") {
          throw new Error("The server did not complete the project. Check the backend.");
        }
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
    // the raw id (not the username) is what the backend needs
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

  // ===================== ADMIN VIEW =====================
  const RESOLVED_KEY = "admin_resolved_projects"; // projects already resolved from this browser
  const resolvedProjects = () => JSON.parse(localStorage.getItem(RESOLVED_KEY) || "[]");

  function adminCard(d) {
    return `
      <article class="project-card bg-white border border-slate-200 rounded-2xl p-6 flex flex-col gap-3">
        <header class="flex items-start justify-between gap-2">
          <h2 class="font-semibold text-lg">${esc(d.title)}</h2>
          <span class="px-2.5 py-1 rounded-full text-xs font-medium shrink-0 bg-red-100 text-red-700">Dispute pending</span>
        </header>
        <p class="text-slate-600 text-sm">${esc(d.description)}</p>
        <p class="text-sm"><strong>Conditions:</strong> ${esc(d.conditions)}</p>
        <p class="text-sm"><strong>Amount locked:</strong> ${money(d.budget)}</p>
        ${Number(d.budget) === 0 ? `<p class="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">The budget is $0: this project may already have been paid.</p>` : ""}
        <p class="text-sm break-all"><strong>Client:</strong> ${esc(d.client_id)}</p>
        <p class="text-sm break-all"><strong>Freelancer:</strong> ${esc(nameOf(d.freelancer_id))}</p>
        <p class="text-sm"><strong>Project status:</strong> ${esc(d.status)}</p>
        <p class="text-sm break-all"><strong>Submitted work:</strong> ${d.work_link ? workLink(d.work_link) : "—"}</p>
        <p class="text-sm"><strong>Deadline:</strong> ${esc(d.deadline)}</p>
        <p class="text-xs text-slate-400 break-all">Project ID: ${esc(d.project_id)}</p>
        <footer class="grid grid-cols-2 gap-2 pt-4 border-t border-slate-200 mt-auto">
          <button data-pay="${esc(d.project_id)}" ${d.freelancer_id ? "" : "disabled"} class="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm disabled:opacity-40">Pay freelancer</button>
          <button data-refund="${esc(d.project_id)}" class="px-3 py-2 rounded-lg bg-slate-800 text-white text-sm disabled:opacity-40">Refund client</button>
        </footer>
      </article>`;
  }

  // GET /disputes
  async function loadDisputes() {
    try {
      const data = await api("/disputes");
      const done = resolvedProjects();
      const seen = new Set(); // one card per project (both sides may complain about the same one)
      const list = (Array.isArray(data) ? data : []).filter((d) => {
        if (done.includes(d.project_id) || seen.has(d.project_id)) return false;
        seen.add(d.project_id);
        return true;
      });
      await loadNames(list.map((d) => d.freelancer_id));
      $("admin-count").textContent = list.length;
      $("admin-grid").innerHTML = list.map(adminCard).join("");
      $("admin-empty").classList.toggle("hidden", list.length > 0);
    } catch (err) {
      setText($("admin-status"), err.message);
    }
  }

  // POST /resolve_dispute: { project_id, to_freelancer, to_client }
  async function resolveDispute(btn) {
    const toFreelancer = btn.hasAttribute("data-pay");
    const projectId = btn.dataset.pay || btn.dataset.refund;
    const who = toFreelancer ? "the FREELANCER" : "the CLIENT";
    if (!confirm("Send the project's money to " + who + "? This cannot be undone.")) return;
    btn.disabled = true;
    try {
      await api("/resolve_dispute", { project_id: projectId, to_freelancer: toFreelancer, to_client: !toFreelancer });
      const done = resolvedProjects();
      done.push(projectId);
      localStorage.setItem(RESOLVED_KEY, JSON.stringify(done));
      setText($("admin-status"), "Dispute resolved: the money was sent to " + who.toLowerCase() + ".");
      await loadDisputes();
    } catch (err) {
      setText($("admin-status"), err.message);
      btn.disabled = false;
    }
  }

  function initAdmin() {
    document.title = "Admin — Disputes";
    $("nav-username").textContent = username + " (admin)";
    $("client-view").classList.add("hidden");
    $("admin-view").classList.remove("hidden");
    $("admin-refresh").addEventListener("click", loadDisputes);
    $("admin-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pay], [data-refund]");
      if (btn) resolveDispute(btn);
    });
    loadDisputes();
    setInterval(loadDisputes, 10000);
  }

  if (username === ADMIN_USERNAME) {
    initAdmin();
  } else {
    $("refresh-btn").addEventListener("click", loadProjects);
    loadProjects();
    setInterval(loadProjects, 10000);
  }
})();