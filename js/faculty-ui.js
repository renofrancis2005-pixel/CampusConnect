/* CampusConnect — Shared UI Utilities for Faculty Module (Member 3)
   Reuses Member 1's auth.js and navigation.js for authentication, header, and sidebar. */
(function (global) {
  "use strict";

  function safeHtml(value) {
    if (typeof escapeHTML === "function") return escapeHTML(value);
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[ch]);
  }

  function formatDate(dateString) {
    if (!dateString) return "—";
    const parsed = new Date(dateString.length === 10 ? `${dateString}T00:00:00` : dateString);
    if (Number.isNaN(parsed.getTime())) return dateString;
    return parsed.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function formatDateTime(dateString) {
    if (!dateString) return "—";
    const parsed = new Date(dateString);
    if (Number.isNaN(parsed.getTime())) return dateString;
    return parsed.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function showAlert(container, message, type = "info") {
    if (!container) return;
    if (!message) {
      container.innerHTML = "";
      container.className = "fc-alert-host";
      return;
    }
    container.className = "fc-alert-host";
    container.innerHTML = `
      <div class="fc-alert fc-alert-${safeHtml(type)}" role="status" aria-live="polite">
        <span>${safeHtml(message)}</span>
        <button type="button" class="fc-alert-close" aria-label="Dismiss message">×</button>
      </div>
    `;
    const closeBtn = container.querySelector(".fc-alert-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        container.innerHTML = "";
      });
    }
  }

  function renderEmptyState({ icon = "📭", title, description, actionHtml = "" }) {
    return `
      <div class="fc-empty-state">
        <div class="fc-empty-icon" aria-hidden="true">${safeHtml(icon)}</div>
        <h3>${safeHtml(title)}</h3>
        <p>${safeHtml(description)}</p>
        ${actionHtml}
      </div>
    `;
  }

  function renderStatusBadge(status) {
    const normalized = String(status || "").toLowerCase();
    let variant = "neutral";
    if (normalized === "present" || normalized === "submitted" || normalized === "active") {
      variant = "success";
    } else if (normalized === "late") {
      variant = "warning";
    } else if (normalized === "absent" || normalized === "overdue") {
      variant = "danger";
    } else if (normalized === "pending") {
      variant = "info";
    }
    return `<span class="fc-badge fc-badge-${variant}">${safeHtml(status)}</span>`;
  }

  function renderDemoNotice(targetId = "demo-notice-slot") {
    const slot = document.getElementById(targetId);
    if (!slot || !global.FacultyAPI || global.FacultyAPI.config.mode !== "demo") return;
    slot.innerHTML = `
      <div class="fc-demo-banner">
        <span class="fc-badge fc-badge-info">Demo Mode</span>
        <span>${safeHtml(global.FacultyAPI.config.demoBannerText)}</span>
      </div>
    `;
  }

  function highlightSidebarLink(hrefName) {
    const sidebar = document.getElementById("app-sidebar");
    if (!sidebar) return;
    sidebar.querySelectorAll(".sidebar-link").forEach(link => {
      if (link.getAttribute("href") === hrefName) {
        link.classList.add("active");
      }
    });
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = false;
    modal.classList.add("open");
    document.body.classList.add("fc-modal-open");
    const closeBtn = modal.querySelector("[data-modal-close]");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove("open");
    modal.hidden = true;
    document.body.classList.remove("fc-modal-open");
  }

  function bindModalEvents(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    modal.querySelectorAll("[data-modal-close]").forEach(btn => {
      btn.addEventListener("click", () => closeModal(modalId));
    });

    modal.addEventListener("click", event => {
      if (event.target === modal) closeModal(modalId);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !modal.hidden) {
        closeModal(modalId);
      }
    });
  }

  function getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  global.FacultyUI = {
    safeHtml,
    formatDate,
    formatDateTime,
    showAlert,
    renderEmptyState,
    renderStatusBadge,
    renderDemoNotice,
    highlightSidebarLink,
    openModal,
    closeModal,
    bindModalEvents,
    getQueryParam
  };
})(window);
