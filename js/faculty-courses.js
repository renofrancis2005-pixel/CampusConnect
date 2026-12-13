/* CampusConnect — My Courses Page Script */
document.addEventListener("DOMContentLoaded", async () => {
  const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!user || user.role !== "faculty") return;

  FacultyUI.renderDemoNotice();
  FacultyUI.bindModalEvents("courseDetailsModal");

  const alertBox = document.getElementById("coursesAlert");
  const searchInput = document.getElementById("courseSearch");
  const departmentFilter = document.getElementById("departmentFilter");
  const semesterFilter = document.getElementById("semesterFilter");
  const resetBtn = document.getElementById("resetCourseFilters");
  const resultCount = document.getElementById("courseResultCount");
  const coursesContainer = document.getElementById("coursesContainer");

  const modalCode = document.getElementById("courseModalCode");
  const modalTitle = document.getElementById("courseModalTitle");
  const modalBody = document.getElementById("courseModalBody");

  let filtersInitialized = false;

  async function loadAndRenderCourses() {
    try {
      const { courses, meta } = await FacultyAPI.getCourses({
        search: searchInput.value,
        department: departmentFilter.value,
        semester: semesterFilter.value
      });

      if (!filtersInitialized) {
        meta.departments.forEach(dept => {
          const opt = document.createElement("option");
          opt.value = dept;
          opt.textContent = dept;
          departmentFilter.appendChild(opt);
        });
        meta.semesters.forEach(sem => {
          const opt = document.createElement("option");
          opt.value = sem;
          opt.textContent = sem;
          semesterFilter.appendChild(opt);
        });
        filtersInitialized = true;
      }

      resultCount.textContent = `Showing ${courses.length} of ${meta.totalAssigned} assigned course${meta.totalAssigned === 1 ? "" : "s"}.`;

      if (courses.length === 0) {
        const hasFilters =
          searchInput.value.trim() !== "" ||
          departmentFilter.value !== "all" ||
          semesterFilter.value !== "all";
        coursesContainer.className = "";
        coursesContainer.innerHTML = FacultyUI.renderEmptyState({
          icon: "🔍",
          title: hasFilters ? "No Matching Courses" : "No Assigned Courses",
          description: hasFilters
            ? "No courses matched your current search or filter criteria."
            : "No courses are currently assigned to your faculty profile.",
          actionHtml: hasFilters
            ? `<button type="button" id="emptyResetCoursesBtn" class="fc-btn fc-btn-secondary fc-btn-sm">Reset Filters</button>`
            : ""
        });
        const emptyReset = document.getElementById("emptyResetCoursesBtn");
        if (emptyReset) {
          emptyReset.addEventListener("click", resetFilters);
        }
        return;
      }

      coursesContainer.className = "fc-course-grid";
      coursesContainer.innerHTML = courses
        .map(course => `
          <article class="fc-course-card">
            <div class="fc-course-top">
              <div>
                <span class="fc-course-code">${FacultyUI.safeHtml(course.code)}</span>
                <h3>${FacultyUI.safeHtml(course.title)}</h3>
              </div>
              ${FacultyUI.renderStatusBadge(course.status || "Active")}
            </div>

            <p class="fc-course-desc">${FacultyUI.safeHtml(course.description)}</p>

            <div class="fc-meta-list">
              <div class="fc-meta-item">
                <strong>Department</strong>
                <span>${FacultyUI.safeHtml(course.department)}</span>
              </div>
              <div class="fc-meta-item">
                <strong>Semester &amp; Credits</strong>
                <span>${FacultyUI.safeHtml(course.semester)} • ${course.credits} Credits</span>
              </div>
              <div class="fc-meta-item">
                <strong>Schedule</strong>
                <span>${FacultyUI.safeHtml(course.schedule)}</span>
              </div>
              <div class="fc-meta-item">
                <strong>Room</strong>
                <span>${FacultyUI.safeHtml(course.room)}</span>
              </div>
              <div class="fc-meta-item">
                <strong>Enrolled Students</strong>
                <span>${course.enrolledCount} Students</span>
              </div>
              <div class="fc-meta-item">
                <strong>Avg Attendance</strong>
                <span>${course.attendanceRate !== null ? `${course.attendanceRate}% (${course.attendanceSessionsCount} sessions)` : "No records yet"}</span>
              </div>
            </div>

            <div class="fc-card-actions">
              <button type="button" class="fc-btn fc-btn-primary fc-btn-sm" data-course-detail="${FacultyUI.safeHtml(course.id)}">View Details</button>
              <a href="attendance.html?courseId=${encodeURIComponent(course.id)}" class="fc-btn fc-btn-secondary fc-btn-sm">Attendance</a>
              <a href="assignments.html?courseId=${encodeURIComponent(course.id)}" class="fc-btn fc-btn-secondary fc-btn-sm">Assignments (${course.assignmentCount})</a>
            </div>
          </article>
        `)
        .join("");
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Failed to load courses.", "error");
    }
  }

  async function openCourseDetail(courseId) {
    try {
      const details = await FacultyAPI.getCourseDetails(courseId);
      const { course, students, assignments } = details;

      modalCode.textContent = course.code;
      modalTitle.textContent = course.title;

      const studentsHtml =
        students.length === 0
          ? `<p class="fc-subtext">No students enrolled in this course yet.</p>`
          : `
            <div class="fc-table-wrap">
              <table class="fc-table">
                <thead>
                  <tr>
                    <th>Roll Number</th>
                    <th>Student Name</th>
                    <th>Email</th>
                    <th>Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  ${students
                    .map(s => `
                      <tr>
                        <td><strong>${FacultyUI.safeHtml(s.rollNumber)}</strong></td>
                        <td>${FacultyUI.safeHtml(s.name)}</td>
                        <td>${FacultyUI.safeHtml(s.email)}</td>
                        <td>${s.attendanceRate !== null ? `${s.attendanceRate}% (${s.sessionsRecorded} sessions)` : "No records"}</td>
                      </tr>
                    `)
                    .join("")}
                </tbody>
              </table>
            </div>
          `;

      const assignmentsHtml =
        assignments.length === 0
          ? `<p class="fc-subtext">No assignments created for this course yet.</p>`
          : `
            <div class="fc-list">
              ${assignments
                .map(asg => `
                  <div class="fc-list-item">
                    <div class="fc-list-item-header">
                      <h4>${FacultyUI.safeHtml(asg.title)}</h4>
                      <span class="fc-badge fc-badge-info">Max ${asg.maxMarks} Marks</span>
                    </div>
                    <p>${FacultyUI.safeHtml(asg.description)}</p>
                    <div class="fc-list-meta">
                      <span>Deadline: ${FacultyUI.formatDateTime(asg.deadline)}</span>
                      <a href="submissions.html?assignmentId=${encodeURIComponent(asg.id)}" class="fc-card-link">View Submissions →</a>
                    </div>
                  </div>
                `)
                .join("")}
            </div>
          `;

      modalBody.innerHTML = `
        <p style="margin-bottom: 14px;">${FacultyUI.safeHtml(course.description)}</p>
        <div class="fc-meta-list" style="margin-bottom: 18px;">
          <div class="fc-meta-item"><strong>Department</strong><span>${FacultyUI.safeHtml(course.department)}</span></div>
          <div class="fc-meta-item"><strong>Semester &amp; Credits</strong><span>${FacultyUI.safeHtml(course.semester)} • ${course.credits} Credits</span></div>
          <div class="fc-meta-item"><strong>Schedule</strong><span>${FacultyUI.safeHtml(course.schedule)}</span></div>
          <div class="fc-meta-item"><strong>Room</strong><span>${FacultyUI.safeHtml(course.room)}</span></div>
          <div class="fc-meta-item"><strong>Enrolled Students</strong><span>${course.enrolledCount}</span></div>
          <div class="fc-meta-item"><strong>Course Attendance</strong><span>${course.attendanceRate !== null ? `${course.attendanceRate}%` : "No records"}</span></div>
        </div>

        <h3 style="color: var(--navy); margin-bottom: 10px;">Enrolled Students (${students.length})</h3>
        <div style="margin-bottom: 20px;">${studentsHtml}</div>

        <h3 style="color: var(--navy); margin-bottom: 10px;">Course Assignments (${assignments.length})</h3>
        ${assignmentsHtml}
      `;

      FacultyUI.openModal("courseDetailsModal");
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Unable to load course details.", "error");
    }
  }

  function resetFilters() {
    searchInput.value = "";
    departmentFilter.value = "all";
    semesterFilter.value = "all";
    loadAndRenderCourses();
  }

  searchInput.addEventListener("input", loadAndRenderCourses);
  departmentFilter.addEventListener("change", loadAndRenderCourses);
  semesterFilter.addEventListener("change", loadAndRenderCourses);
  resetBtn.addEventListener("click", resetFilters);

  coursesContainer.addEventListener("click", event => {
    const btn = event.target.closest("[data-course-detail]");
    if (!btn) return;
    openCourseDetail(btn.getAttribute("data-course-detail"));
  });

  await loadAndRenderCourses();

  const preselectedCourse = FacultyUI.getQueryParam("courseId");
  if (preselectedCourse) {
    openCourseDetail(preselectedCourse);
  }
});

