/* CampusConnect — Announcements Page Script */
document.addEventListener("DOMContentLoaded", async () => {
  const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!user || user.role !== "faculty") return;

  FacultyUI.renderDemoNotice();
  FacultyUI.bindModalEvents("deleteAnnouncementModal");

  const alertBox = document.getElementById("announcementsAlert");
  const form = document.getElementById("announcementForm");
  const titleInput = document.getElementById("annTitle");
  const audienceSelect = document.getElementById("annAudience");
  const messageInput = document.getElementById("annMessage");
  const publishBtn = document.getElementById("publishAnnouncementBtn");

  const titleError = document.getElementById("annTitleError");
  const audienceError = document.getElementById("annAudienceError");
  const messageError = document.getElementById("annMessageError");

  const searchInput = document.getElementById("annSearch");
  const audienceFilter = document.getElementById("annAudienceFilter");
  const listContainer = document.getElementById("announcementsList");

  const deleteModalMessage = document.getElementById("deleteModalMessage");
  const confirmDeleteBtn = document.getElementById("confirmDeleteAnnouncementBtn");

  let isSubmitting = false;
  let pendingDeleteId = null;

  function clearFieldErrors() {
    titleError.textContent = "";
    audienceError.textContent = "";
    messageError.textContent = "";
  }

  function validateForm() {
    clearFieldErrors();
    let valid = true;

    if (titleInput.value.trim().length < 3) {
      titleError.textContent = "Enter a title of at least 3 characters.";
      valid = false;
    }
    if (!audienceSelect.value) {
      audienceError.textContent = "Please select the intended audience.";
      valid = false;
    }
    if (messageInput.value.trim().length < 10) {
      messageError.textContent = "Announcement message must be at least 10 characters.";
      valid = false;
    }

    return valid;
  }

  async function populateAudienceOptions() {
    const { courses } = await FacultyAPI.getCourses();
    if (courses.length === 0) return;

    const group = document.createElement("optgroup");
    group.label = "Specific Assigned Courses";
    courses.forEach(course => {
      const opt = document.createElement("option");
      opt.value = `course:${course.id}`;
      opt.textContent = `${course.code} — ${course.title}`;
      group.appendChild(opt);
    });
    audienceSelect.appendChild(group);

    const filterGroup = document.createElement("optgroup");
    filterGroup.label = "By Course";
    courses.forEach(course => {
      const opt = document.createElement("option");
      opt.value = `course:${course.id}`;
      opt.textContent = `${course.code} — ${course.title}`;
      filterGroup.appendChild(opt);
    });
    audienceFilter.appendChild(filterGroup);
  }

  async function loadAndRenderAnnouncements() {
    try {
      const announcements = await FacultyAPI.getAnnouncements({
        audience: audienceFilter.value,
        search: searchInput.value
      });

      if (announcements.length === 0) {
        const hasFilters = audienceFilter.value !== "all" || searchInput.value.trim() !== "";
        listContainer.innerHTML = FacultyUI.renderEmptyState({
          icon: "📢",
          title: hasFilters ? "No Matching Announcements" : "No Announcements Published",
          description: hasFilters
            ? "No announcements matched your current search or audience filter."
            : "Publish your first announcement using the form on the left."
        });
        return;
      }

      listContainer.innerHTML = announcements
        .map(item => `
          <article class="fc-list-item">
            <div class="fc-list-item-header">
              <div>
                <h3>${FacultyUI.safeHtml(item.title)}</h3>
              </div>
              <div class="fc-header-actions">
                <span class="fc-badge fc-badge-info">${FacultyUI.safeHtml(item.audienceLabel)}</span>
                ${item.canDelete ? `<button type="button" class="fc-btn fc-btn-danger fc-btn-sm" data-delete-announcement="${FacultyUI.safeHtml(item.id)}" data-delete-title="${FacultyUI.safeHtml(item.title)}">Delete</button>` : ""}
              </div>
            </div>
            <p>${FacultyUI.safeHtml(item.message)}</p>
            <div class="fc-list-meta">
              <span>Published by <strong>${FacultyUI.safeHtml(item.authorName)}</strong> (${FacultyUI.safeHtml(item.authorRole)})</span>
              <span>•</span>
              <span>${FacultyUI.safeHtml(FacultyUI.formatDateTime(item.createdAt))}</span>
            </div>
          </article>
        `)
        .join("");
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Failed to load announcements.", "error");
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!validateForm()) return;

    isSubmitting = true;
    publishBtn.disabled = true;
    publishBtn.textContent = "Publishing...";

    try {
      const created = await FacultyAPI.createAnnouncement({
        title: titleInput.value,
        audience: audienceSelect.value,
        message: messageInput.value
      });

      form.reset();
      clearFieldErrors();
      FacultyUI.showAlert(
        alertBox,
        `Announcement "${created.title}" published to ${created.audienceLabel}.`,
        "success"
      );
      await loadAndRenderAnnouncements();
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Failed to publish announcement.", "error");
    } finally {
      isSubmitting = false;
      publishBtn.disabled = false;
      publishBtn.textContent = "Publish Announcement";
    }
  });

  form.addEventListener("reset", () => {
    setTimeout(clearFieldErrors, 0);
  });

  listContainer.addEventListener("click", event => {
    const deleteBtn = event.target.closest("[data-delete-announcement]");
    if (!deleteBtn) return;
    pendingDeleteId = deleteBtn.getAttribute("data-delete-announcement");
    const title = deleteBtn.getAttribute("data-delete-title") || "this announcement";
    deleteModalMessage.textContent = `Are you sure you want to delete "${title}"? This action cannot be undone.`;
    FacultyUI.openModal("deleteAnnouncementModal");
  });

  confirmDeleteBtn.addEventListener("click", async () => {
    if (!pendingDeleteId) return;
    confirmDeleteBtn.disabled = true;
    confirmDeleteBtn.textContent = "Deleting...";

    try {
      await FacultyAPI.deleteAnnouncement(pendingDeleteId);
      FacultyUI.closeModal("deleteAnnouncementModal");
      FacultyUI.showAlert(alertBox, "Announcement deleted successfully.", "success");
      pendingDeleteId = null;
      await loadAndRenderAnnouncements();
    } catch (error) {
      console.error(error);
      FacultyUI.closeModal("deleteAnnouncementModal");
      FacultyUI.showAlert(alertBox, error.message || "Unable to delete announcement.", "error");
    } finally {
      confirmDeleteBtn.disabled = false;
      confirmDeleteBtn.textContent = "Delete Announcement";
    }
  });

  searchInput.addEventListener("input", loadAndRenderAnnouncements);
  audienceFilter.addEventListener("change", loadAndRenderAnnouncements);

  try {
    await populateAudienceOptions();
    await loadAndRenderAnnouncements();
  } catch (error) {
    console.error(error);
    FacultyUI.showAlert(alertBox, error.message || "Unable to initialize announcements page.", "error");
  }
});

