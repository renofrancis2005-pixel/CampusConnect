/* Shared role-based dashboard navigation */
document.addEventListener("DOMContentLoaded", () => {
  if (!protectPage()) return;
  const user = getCurrentUser();
  if (!user) return;

  const header = document.getElementById("app-header");
  const sidebar = document.getElementById("app-sidebar");
  if (!header || !sidebar) return;

  const menus = {
    admin: [
      ["Dashboard", "dashboard.html"], ["Manage Students", "students.html"],
      ["Manage Faculty", "faculty.html"], ["Courses", "courses.html"],
      ["Announcements", "announcements.html"]
    ],
    faculty: [
      ["Dashboard", "dashboard.html"], ["My Courses", "courses.html"],
      ["Attendance", "attendance.html"], ["Assignments", "assignments.html"],
      ["Announcements", "announcements.html"]
    ],
    student: [
      ["Dashboard", "dashboard.html"], ["My Attendance", "attendance.html"],
      ["My Assignments", "assignments.html"], ["My Marks", "marks.html"],
      ["Announcements", "announcements.html"], ["My Profile", "profile.html"]
    ]
  };

  header.innerHTML = `
    <div class="app-header">
      <button class="menu-toggle" id="menuToggle" aria-label="Toggle navigation"
        aria-expanded="false" aria-controls="app-sidebar">☰</button>
      <a href="../index.html" class="brand"><span class="brand-icon">CC</span><span>CampusConnect</span></a>
      <div class="app-header-right">
        <span class="app-user">${escapeHTML(user.name)} (${escapeHTML(user.role)})</span>
        <button class="logout-btn" id="logoutButton">Logout</button>
      </div>
    </div>`;

  const links = menus[user.role] || [];
  sidebar.innerHTML = `<div class="sidebar-heading">${escapeHTML(user.role)} MENU</div>` +
    links.map(([name, url]) => `<a href="${url}" class="sidebar-link">${escapeHTML(name)}</a>`).join("");

  document.getElementById("logoutButton").addEventListener("click", logoutUser);
  const toggle = document.getElementById("menuToggle");
  toggle.addEventListener("click", () => {
    const open = sidebar.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  const currentPage = window.location.pathname.split("/").pop();
  sidebar.querySelectorAll(".sidebar-link").forEach(link => {
    if (link.getAttribute("href") === currentPage) link.classList.add("active");
  });
});

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
