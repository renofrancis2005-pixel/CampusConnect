/* CampusConnect — Faculty Dashboard Page Script */
document.addEventListener("DOMContentLoaded", async () => {
  const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!user || user.role !== "faculty") return;

  FacultyUI.renderDemoNotice();

  const alertBox = document.getElementById("dashboardAlert");
  const welcomeHeading = document.getElementById("welcomeHeading");
  const welcomeSubtext = document.getElementById("welcomeSubtext");
  const statsContainer = document.getElementById("dashboardStats");
  const coursesContainer = document.getElementById("dashboardCourses");
  const announcementsContainer = document.getElementById("dashboardAnnouncements");
  const submissionsContainer = document.getElementById("dashboardSubmissions");

  welcomeHeading.textContent = `Welcome, ${user.name}`;
  welcomeSubtext.textContent = `${user.email} • Faculty Portal Overview`;

  try {
    const summary = await FacultyAPI.getDashboardSummary();
    const { stats, assignedCourses, recentAnnouncements, submissionOverview } = summary;

    statsContainer.innerHTML = `
      <a href="courses.html" class="fc-stat-card">
        <div class="fc-stat-top">
          <span class="fc-stat-label">Assigned Courses</span>
          <span class="fc-stat-icon" aria-hidden="true">📚</span>
        </div>
        <div class="fc-stat-value">${stats.totalCourses}</div>
        <div class="fc-stat-hint">View course details &amp; rosters</div>
      </a>
      <a href="courses.html" class="fc-stat-card">
        <div class="fc-stat-top">
          <span class="fc-stat-label">Total Students</span>
          <span class="fc-stat-icon" aria-hidden="true">🎓</span>
        </div>
        <div class="fc-stat-value">${stats.totalStudents}</div>
        <div class="fc-stat-hint">Unique students across your courses</div>
      </a>
      <a href="assignments.html" class="fc-stat-card">
        <div class="fc-stat-top">
          <span class="fc-stat-label">Assignments</span>
          <span class="fc-stat-icon" aria-hidden="true">📝</span>
        </div>
        <div class="fc-stat-value">${stats.totalAssignments}</div>
        <div class="fc-stat-hint">Create &amp; review coursework</div>
      </a>
      <a href="announcements.html" class="fc-stat-card">
        <div class="fc-stat-top">
          <span class="fc-stat-label">Announcements</span>
          <span class="fc-stat-icon" aria-hidden="true">📢</span>
        </div>
        <div class="fc-stat-value">${stats.totalAnnouncements}</div>
        <div class="fc-stat-hint">Published campus &amp; class updates</div>
      </a>
    `;

    if (assignedCourses.length === 0) {
      coursesContainer.innerHTML = FacultyUI.renderEmptyState({
        icon: "📚",
        title: "No Assigned Courses",
        description: "Courses assigned to your faculty account will appear here once added by administration."
      });
    } else {
      coursesContainer.innerHTML = assignedCourses
        .map(course => `
          <article class="fc-list-item">
            <div class="fc-list-item-header">
              <div>
                <span class="fc-course-code">${FacultyUI.safeHtml(course.code)}</span>
                <h3>${FacultyUI.safeHtml(course.title)}</h3>
              </div>
              ${FacultyUI.renderStatusBadge(course.status || "Active")}
            </div>
            <div class="fc-list-meta">
              <span>${FacultyUI.safeHtml(course.semester)}</span>
              <span>•</span>
              <span>${course.enrolledCount} Students</span>
              <span>•</span>
              <span>${course.attendanceRate !== null ? `${course.attendanceRate}% Avg Attendance` : "No attendance yet"}</span>
            </div>
            <div class="fc-list-meta">
              <span>${FacultyUI.safeHtml(course.schedule)}</span>
              <span>•</span>
              <span>${FacultyUI.safeHtml(course.room)}</span>
            </div>
            <div class="fc-card-actions" style="margin-top: 12px;">
              <a href="attendance.html?courseId=${encodeURIComponent(course.id)}" class="fc-btn fc-btn-secondary fc-btn-sm">Mark Attendance</a>
              <a href="courses.html?courseId=${encodeURIComponent(course.id)}" class="fc-btn fc-btn-primary fc-btn-sm">Course Details</a>
            </div>
          </article>
        `)
        .join("");
    }

    if (recentAnnouncements.length === 0) {
      announcementsContainer.innerHTML = FacultyUI.renderEmptyState({
        icon: "📢",
        title: "No Recent Announcements",
        description: "Publish an announcement to share updates with students or faculty.",
        actionHtml: `<a href="announcements.html" class="fc-btn fc-btn-primary fc-btn-sm">Publish Announcement</a>`
      });
    } else {
      announcementsContainer.innerHTML = recentAnnouncements
        .map(item => `
          <article class="fc-list-item">
            <div class="fc-list-item-header">
              <h3>${FacultyUI.safeHtml(item.title)}</h3>
              <span class="fc-badge fc-badge-info">${FacultyUI.safeHtml(item.audienceLabel)}</span>
            </div>
            <p>${FacultyUI.safeHtml(item.message)}</p>
            <div class="fc-list-meta">
              <span>By ${FacultyUI.safeHtml(item.authorName)}</span>
              <span>•</span>
              <span>${FacultyUI.formatDateTime(item.createdAt)}</span>
            </div>
          </article>
        `)
        .join("");
    }

    const totalSubs = submissionOverview.total;
    const completedSubs = submissionOverview.submitted + submissionOverview.late;
    const completionPct = totalSubs > 0 ? Math.round((completedSubs / totalSubs) * 100) : 0;

    submissionsContainer.innerHTML = `
      <div class="fc-att-counts" style="margin-bottom: 10px;">
        <span class="fc-badge fc-badge-success">Submitted: ${submissionOverview.submitted}</span>
        <span class="fc-badge fc-badge-warning">Late: ${submissionOverview.late}</span>
        <span class="fc-badge fc-badge-info">Pending: ${submissionOverview.pending}</span>
      </div>
      <p class="fc-subtext">${completedSubs} of ${totalSubs} total expected student submissions received (${completionPct}%).</p>
      <div class="fc-progress-bar" aria-hidden="true">
        <div class="fc-progress-fill" style="width: ${completionPct}%"></div>
      </div>
    `;
  } catch (error) {
    console.error(error);
    FacultyUI.showAlert(alertBox, error.message || "Unable to load dashboard data.", "error");
  }
});

