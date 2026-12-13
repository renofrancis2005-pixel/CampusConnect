/* CampusConnect — Student Submissions Page Script */
document.addEventListener("DOMContentLoaded", async () => {
  const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!user || user.role !== "faculty") return;

  FacultyUI.highlightSidebarLink("assignments.html");
  FacultyUI.renderDemoNotice();
  FacultyUI.bindModalEvents("submissionDetailModal");

  const alertBox = document.getElementById("submissionsAlert");
  const statsContainer = document.getElementById("submissionStats");
  const assignmentFilter = document.getElementById("subAssignmentFilter");
  const courseFilter = document.getElementById("subCourseFilter");
  const statusFilter = document.getElementById("subStatusFilter");
  const searchInput = document.getElementById("subSearchInput");
  const resetBtn = document.getElementById("resetSubmissionFilters");
  const submissionsContainer = document.getElementById("submissionsContainer");

  const subModalCourse = document.getElementById("subModalCourse");
  const subModalTitle = document.getElementById("subModalTitle");
  const subModalBody = document.getElementById("subModalBody");

  let filtersInitialized = false;
  let cachedSubmissions = [];

  async function loadAndRenderSubmissions() {
    try {
      const data = await FacultyAPI.getSubmissions({
        assignmentId: assignmentFilter.value,
        courseId: courseFilter.value,
        status: statusFilter.value,
        search: searchInput.value
      });

      if (!filtersInitialized) {
        data.courses.forEach(course => {
          const opt = document.createElement("option");
          opt.value = course.id;
          opt.textContent = `${course.code} — ${course.title}`;
          courseFilter.appendChild(opt);
        });

        data.assignments.forEach(asg => {
          const opt = document.createElement("option");
          opt.value = asg.id;
          opt.textContent = `${asg.courseId}: ${asg.title}`;
          assignmentFilter.appendChild(opt);
        });

        filtersInitialized = true;

        const paramAssignment = FacultyUI.getQueryParam("assignmentId");
        const paramCourse = FacultyUI.getQueryParam("courseId");
        let needsReload = false;

        if (paramAssignment && data.assignments.some(a => a.id === paramAssignment)) {
          assignmentFilter.value = paramAssignment;
          needsReload = true;
        }
        if (paramCourse && data.courses.some(c => c.id === paramCourse)) {
          courseFilter.value = paramCourse;
          needsReload = true;
        }
        if (needsReload) {
          return loadAndRenderSubmissions();
        }
      }

      const { submissions, summary } = data;
      cachedSubmissions = submissions;

      statsContainer.innerHTML = `
        <div class="fc-stat-card">
          <div class="fc-stat-top">
            <span class="fc-stat-label">Total Expected</span>
            <span class="fc-stat-icon" aria-hidden="true">📄</span>
          </div>
          <div class="fc-stat-value">${summary.total}</div>
          <div class="fc-stat-hint">Submission rate: ${summary.completionRate}%</div>
        </div>
        <div class="fc-stat-card">
          <div class="fc-stat-top">
            <span class="fc-stat-label">Submitted</span>
            <span class="fc-stat-icon" aria-hidden="true">✅</span>
          </div>
          <div class="fc-stat-value">${summary.submitted}</div>
          <div class="fc-stat-hint">Turned in before deadline</div>
        </div>
        <div class="fc-stat-card">
          <div class="fc-stat-top">
            <span class="fc-stat-label">Late</span>
            <span class="fc-stat-icon" aria-hidden="true">⏰</span>
          </div>
          <div class="fc-stat-value">${summary.late}</div>
          <div class="fc-stat-hint">Submitted past deadline</div>
        </div>
        <div class="fc-stat-card">
          <div class="fc-stat-top">
            <span class="fc-stat-label">Pending</span>
            <span class="fc-stat-icon" aria-hidden="true">⏳</span>
          </div>
          <div class="fc-stat-value">${summary.pending}</div>
          <div class="fc-stat-hint">Awaiting student upload</div>
        </div>
      `;

      if (submissions.length === 0) {
        const hasFilters =
          assignmentFilter.value !== "all" ||
          courseFilter.value !== "all" ||
          statusFilter.value !== "all" ||
          searchInput.value.trim() !== "";

        submissionsContainer.innerHTML = FacultyUI.renderEmptyState({
          icon: "📂",
          title: hasFilters ? "No Matching Submissions" : "No Submissions Found",
          description: hasFilters
            ? "No student submissions match the current filter combination."
            : "Create an assignment to start tracking student submissions.",
          actionHtml: hasFilters
            ? `<button type="button" id="emptyResetSubBtn" class="fc-btn fc-btn-secondary fc-btn-sm">Reset Filters</button>`
            : `<a href="assignments.html" class="fc-btn fc-btn-primary fc-btn-sm">Go to Assignments</a>`
        });

        const emptyResetBtn = document.getElementById("emptyResetSubBtn");
        if (emptyResetBtn) emptyResetBtn.addEventListener("click", resetFilters);
        return;
      }

      submissionsContainer.innerHTML = `
        <div class="fc-table-wrap">
          <table class="fc-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Assignment &amp; Course</th>
                <th>Deadline</th>
                <th>Submitted Date</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              ${submissions
                .map(sub => `
                  <tr>
                    <td>
                      <strong>${FacultyUI.safeHtml(sub.studentName)}</strong>
                      <span class="fc-subtext">${FacultyUI.safeHtml(sub.rollNumber)} • ${FacultyUI.safeHtml(sub.studentEmail)}</span>
                    </td>
                    <td>
                      <strong>${FacultyUI.safeHtml(sub.assignmentTitle)}</strong>
                      <span class="fc-subtext">${FacultyUI.safeHtml(sub.courseCode)} — ${FacultyUI.safeHtml(sub.courseTitle)}</span>
                    </td>
                    <td>${FacultyUI.safeHtml(FacultyUI.formatDateTime(sub.deadline))}</td>
                    <td>${sub.submittedAt ? FacultyUI.safeHtml(FacultyUI.formatDateTime(sub.submittedAt)) : `<span class="fc-subtext">Not submitted</span>`}</td>
                    <td>${FacultyUI.renderStatusBadge(sub.status)}</td>
                    <td>
                      <button type="button" class="fc-btn fc-btn-secondary fc-btn-sm" data-submission-id="${FacultyUI.safeHtml(sub.id)}">Inspect</button>
                    </td>
                  </tr>
                `)
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Failed to load student submissions.", "error");
    }
  }

  function openSubmissionDetail(submissionId) {
    const sub = cachedSubmissions.find(s => s.id === submissionId);
    if (!sub) return;

    subModalCourse.textContent = `${sub.courseCode} • ${sub.rollNumber}`;
    subModalTitle.textContent = sub.assignmentTitle;
    subModalBody.innerHTML = `
      <div class="fc-meta-list" style="margin-bottom: 16px;">
        <div class="fc-meta-item"><strong>Student</strong><span>${FacultyUI.safeHtml(sub.studentName)} (${FacultyUI.safeHtml(sub.rollNumber)})</span></div>
        <div class="fc-meta-item"><strong>Email</strong><span>${FacultyUI.safeHtml(sub.studentEmail)}</span></div>
        <div class="fc-meta-item"><strong>Course</strong><span>${FacultyUI.safeHtml(sub.courseCode)} — ${FacultyUI.safeHtml(sub.courseTitle)}</span></div>
        <div class="fc-meta-item"><strong>Status</strong><span>${FacultyUI.renderStatusBadge(sub.status)}</span></div>
        <div class="fc-meta-item"><strong>Deadline</strong><span>${FacultyUI.safeHtml(FacultyUI.formatDateTime(sub.deadline))}</span></div>
        <div class="fc-meta-item"><strong>Submitted Date</strong><span>${sub.submittedAt ? FacultyUI.safeHtml(FacultyUI.formatDateTime(sub.submittedAt)) : "Not submitted yet"}</span></div>
        <div class="fc-meta-item"><strong>Uploaded File</strong><span>${sub.fileName ? FacultyUI.safeHtml(sub.fileName) : "No file uploaded"}</span></div>
        <div class="fc-meta-item"><strong>Max Marks</strong><span>${sub.maxMarks}</span></div>
      </div>
      <div class="fc-list-item">
        <h4>Student Notes / Remarks</h4>
        <p style="margin-top: 6px;">${sub.remarks ? FacultyUI.safeHtml(sub.remarks) : "No remarks provided."}</p>
      </div>
    `;
    FacultyUI.openModal("submissionDetailModal");
  }

  function resetFilters() {
    assignmentFilter.value = "all";
    courseFilter.value = "all";
    statusFilter.value = "all";
    searchInput.value = "";
    loadAndRenderSubmissions();
  }

  assignmentFilter.addEventListener("change", loadAndRenderSubmissions);
  courseFilter.addEventListener("change", loadAndRenderSubmissions);
  statusFilter.addEventListener("change", loadAndRenderSubmissions);
  searchInput.addEventListener("input", loadAndRenderSubmissions);
  resetBtn.addEventListener("click", resetFilters);

  submissionsContainer.addEventListener("click", event => {
    const btn = event.target.closest("[data-submission-id]");
    if (!btn) return;
    openSubmissionDetail(btn.getAttribute("data-submission-id"));
  });

  await loadAndRenderSubmissions();
});

