/* CampusConnect — Attendance Management Page Script */
document.addEventListener("DOMContentLoaded", async () => {
  const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!user || user.role !== "faculty") return;

  FacultyUI.renderDemoNotice();
  FacultyUI.bindModalEvents("attendanceDetailModal");

  const alertBox = document.getElementById("attendanceAlert");
  const duplicateSlot = document.getElementById("duplicateWarningSlot");
  const courseSelect = document.getElementById("attCourseSelect");
  const dateInput = document.getElementById("attDateInput");
  const rosterSection = document.getElementById("attendanceRosterSection");
  const formActions = document.getElementById("attendanceFormActions");
  const saveBtn = document.getElementById("saveAttendanceBtn");
  const attendanceForm = document.getElementById("attendanceForm");

  const historyCourseFilter = document.getElementById("historyCourseFilter");
  const historyDateFilter = document.getElementById("historyDateFilter");
  const resetHistoryBtn = document.getElementById("resetHistoryFilters");
  const historyContainer = document.getElementById("attendanceHistoryContainer");

  const attModalCourse = document.getElementById("attModalCourse");
  const attModalTitle = document.getElementById("attModalTitle");
  const attModalBody = document.getElementById("attModalBody");

  const todayISO = FacultyAPI.formatTodayISO();
  dateInput.value = todayISO;
  dateInput.max = todayISO;

  let currentStudents = [];
  let cachedHistory = [];
  let isSubmitting = false;

  async function initializeCourses() {
    const { courses } = await FacultyAPI.getCourses();
    courses.forEach(course => {
      const opt1 = document.createElement("option");
      opt1.value = course.id;
      opt1.textContent = `${course.code} — ${course.title} (${course.enrolledCount} students)`;
      courseSelect.appendChild(opt1);

      const opt2 = document.createElement("option");
      opt2.value = course.id;
      opt2.textContent = `${course.code} — ${course.title}`;
      historyCourseFilter.appendChild(opt2);
    });

    const preselectedCourse = FacultyUI.getQueryParam("courseId");
    if (preselectedCourse && courses.some(c => c.id === preselectedCourse)) {
      courseSelect.value = preselectedCourse;
    }
  }

  function updateLiveCounts() {
    const presentBadge = document.getElementById("livePresentCount");
    const absentBadge = document.getElementById("liveAbsentCount");
    if (!presentBadge || !absentBadge) return;

    const checked = rosterSection.querySelectorAll('input[type="radio"]:checked');
    let present = 0;
    let absent = 0;
    checked.forEach(input => {
      if (input.value === "Present") present += 1;
      else if (input.value === "Absent") absent += 1;
    });
    presentBadge.textContent = `Present: ${present}`;
    absentBadge.textContent = `Absent: ${absent}`;
  }

  function setAllStatuses(status) {
    rosterSection.querySelectorAll(`input[type="radio"][value="${status}"]`).forEach(radio => {
      radio.checked = true;
    });
    updateLiveCounts();
  }

  async function refreshRosterState() {
    FacultyUI.showAlert(duplicateSlot, "");
    const courseId = courseSelect.value;
    const date = dateInput.value;

    if (!courseId) {
      currentStudents = [];
      formActions.hidden = true;
      rosterSection.innerHTML = FacultyUI.renderEmptyState({
        icon: "📅",
        title: "Select a Course & Date",
        description: "Choose one of your assigned courses and a date above to load the enrolled student roster."
      });
      return;
    }

    if (!date) {
      currentStudents = [];
      formActions.hidden = true;
      rosterSection.innerHTML = FacultyUI.renderEmptyState({
        icon: "🗓️",
        title: "Select an Attendance Date",
        description: "Pick a valid date to record attendance for this course."
      });
      return;
    }

    if (date > todayISO) {
      currentStudents = [];
      formActions.hidden = true;
      FacultyUI.showAlert(duplicateSlot, "Attendance cannot be recorded for a future date.", "warning");
      rosterSection.innerHTML = "";
      return;
    }

    try {
      const existing = await FacultyAPI.getAttendanceByCourseAndDate(courseId, date);
      if (existing) {
        currentStudents = [];
        formActions.hidden = true;
        saveBtn.disabled = true;

        duplicateSlot.innerHTML = `
          <div class="fc-alert fc-alert-warning" role="status">
            <span>Duplicate prevented: Attendance for <strong>${FacultyUI.safeHtml(courseId)}</strong> on <strong>${FacultyUI.safeHtml(FacultyUI.formatDate(date))}</strong> was already recorded.</span>
            <button type="button" id="viewExistingSessionBtn" class="fc-btn fc-btn-secondary fc-btn-sm">View Record</button>
          </div>
        `;
        const viewExistingBtn = document.getElementById("viewExistingSessionBtn");
        if (viewExistingBtn) {
          viewExistingBtn.addEventListener("click", () => openSessionDetail(existing.id));
        }

        rosterSection.innerHTML = FacultyUI.renderEmptyState({
          icon: "🔒",
          title: "Attendance Already Recorded",
          description: `An attendance session already exists for ${courseId} on ${FacultyUI.formatDate(date)}. Duplicate entries for the same course and date are blocked.`
        });
        return;
      }

      const students = await FacultyAPI.getCourseStudents(courseId);
      currentStudents = students;

      if (students.length === 0) {
        formActions.hidden = true;
        rosterSection.innerHTML = FacultyUI.renderEmptyState({
          icon: "👥",
          title: "No Students Enrolled",
          description: "There are no students enrolled in this course."
        });
        return;
      }

      saveBtn.disabled = false;
      formActions.hidden = false;

      rosterSection.innerHTML = `
        <div class="fc-att-summary-bar">
          <div class="fc-att-counts">
            <span>Total Students: ${students.length}</span>
            <span id="livePresentCount" class="fc-badge fc-badge-success">Present: ${students.length}</span>
            <span id="liveAbsentCount" class="fc-badge fc-badge-danger">Absent: 0</span>
          </div>
          <div class="fc-header-actions">
            <button type="button" id="markAllPresentBtn" class="fc-btn fc-btn-secondary fc-btn-sm">Mark All Present</button>
            <button type="button" id="markAllAbsentBtn" class="fc-btn fc-btn-secondary fc-btn-sm">Mark All Absent</button>
          </div>
        </div>
        <div class="fc-table-wrap">
          <table class="fc-table">
            <thead>
              <tr>
                <th>Roll Number</th>
                <th>Student Name</th>
                <th>Email</th>
                <th>Attendance Status</th>
              </tr>
            </thead>
            <tbody>
              ${students
                .map(student => `
                  <tr>
                    <td><strong>${FacultyUI.safeHtml(student.rollNumber)}</strong></td>
                    <td>${FacultyUI.safeHtml(student.name)}</td>
                    <td>${FacultyUI.safeHtml(student.email)}</td>
                    <td>
                      <div class="fc-att-toggle" role="radiogroup" aria-label="Attendance for ${FacultyUI.safeHtml(student.name)}">
                        <label class="fc-att-option">
                          <input type="radio" name="att_student_${student.id}" value="Present" checked>
                          <span>Present</span>
                        </label>
                        <label class="fc-att-option">
                          <input type="radio" name="att_student_${student.id}" value="Absent">
                          <span>Absent</span>
                        </label>
                      </div>
                    </td>
                  </tr>
                `)
                .join("")}
            </tbody>
          </table>
        </div>
      `;

      document.getElementById("markAllPresentBtn").addEventListener("click", () => setAllStatuses("Present"));
      document.getElementById("markAllAbsentBtn").addEventListener("click", () => setAllStatuses("Absent"));
      rosterSection.querySelectorAll('input[type="radio"]').forEach(radio => {
        radio.addEventListener("change", updateLiveCounts);
      });
      updateLiveCounts();
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Unable to load course roster.", "error");
    }
  }

  async function loadAndRenderHistory() {
    try {
      const sessions = await FacultyAPI.getAttendanceHistory({
        courseId: historyCourseFilter.value,
        date: historyDateFilter.value
      });
      cachedHistory = sessions;

      if (sessions.length === 0) {
        const hasFilter = historyCourseFilter.value !== "all" || historyDateFilter.value !== "";
        historyContainer.innerHTML = FacultyUI.renderEmptyState({
          icon: "📋",
          title: hasFilter ? "No Matching Attendance History" : "No Attendance Records Yet",
          description: hasFilter
            ? "No saved attendance sessions match your selected course or date filter."
            : "Saved class attendance sessions will appear here."
        });
        return;
      }

      historyContainer.innerHTML = `
        <div class="fc-table-wrap">
          <table class="fc-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Course</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Attendance %</th>
                <th>Recorded At</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${sessions
                .map(session => `
                  <tr>
                    <td><strong>${FacultyUI.safeHtml(FacultyUI.formatDate(session.date))}</strong></td>
                    <td>
                      <strong>${FacultyUI.safeHtml(session.courseCode)}</strong>
                      <span class="fc-subtext">${FacultyUI.safeHtml(session.courseTitle)}</span>
                    </td>
                    <td><span class="fc-badge fc-badge-success">${session.presentCount}</span></td>
                    <td><span class="fc-badge fc-badge-danger">${session.absentCount}</span></td>
                    <td><strong>${session.percentage}%</strong> <span class="fc-subtext">(${session.presentCount}/${session.totalCount})</span></td>
                    <td>${FacultyUI.safeHtml(FacultyUI.formatDateTime(session.recordedAt))}</td>
                    <td>
                      <button type="button" class="fc-btn fc-btn-secondary fc-btn-sm" data-session-id="${FacultyUI.safeHtml(session.id)}">View Details</button>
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
      FacultyUI.showAlert(alertBox, error.message || "Unable to load attendance history.", "error");
    }
  }

  async function openSessionDetail(sessionId) {
    let session = cachedHistory.find(s => s.id === sessionId);
    if (!session) {
      const all = await FacultyAPI.getAttendanceHistory({});
      cachedHistory = all;
      session = all.find(s => s.id === sessionId);
    }
    if (!session) return;

    attModalCourse.textContent = session.courseCode;
    attModalTitle.textContent = `${session.courseTitle} — ${FacultyUI.formatDate(session.date)}`;
    attModalBody.innerHTML = `
      <div class="fc-att-counts" style="margin-bottom: 16px;">
        <span class="fc-badge fc-badge-success">Present: ${session.presentCount}</span>
        <span class="fc-badge fc-badge-danger">Absent: ${session.absentCount}</span>
        <span class="fc-badge fc-badge-info">Attendance: ${session.percentage}%</span>
      </div>
      <div class="fc-table-wrap">
        <table class="fc-table">
          <thead>
            <tr>
              <th>Roll Number</th>
              <th>Student Name</th>
              <th>Email</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${session.records
              .map(rec => `
                <tr>
                  <td><strong>${FacultyUI.safeHtml(rec.rollNumber)}</strong></td>
                  <td>${FacultyUI.safeHtml(rec.studentName)}</td>
                  <td>${FacultyUI.safeHtml(rec.email)}</td>
                  <td>${FacultyUI.renderStatusBadge(rec.status)}</td>
                </tr>
              `)
              .join("")}
          </tbody>
        </table>
      </div>
    `;
    FacultyUI.openModal("attendanceDetailModal");
  }

  attendanceForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (isSubmitting) return;

    const courseId = courseSelect.value;
    const date = dateInput.value;

    if (!courseId || !date || currentStudents.length === 0) {
      FacultyUI.showAlert(alertBox, "Please select a valid course and date with enrolled students.", "error");
      return;
    }

    const records = [];
    for (const student of currentStudents) {
      const selected = rosterSection.querySelector(`input[name="att_student_${student.id}"]:checked`);
      if (!selected) {
        FacultyUI.showAlert(alertBox, `Please mark Present or Absent for ${student.name}.`, "error");
        return;
      }
      records.push({ studentId: student.id, status: selected.value });
    }

    isSubmitting = true;
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
      await FacultyAPI.saveAttendance({ courseId, date, records });
      FacultyUI.showAlert(
        alertBox,
        `Attendance for ${courseId} on ${FacultyUI.formatDate(date)} saved successfully.`,
        "success"
      );
      await loadAndRenderHistory();
      await refreshRosterState();
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Failed to save attendance.", "error");
      saveBtn.disabled = false;
    } finally {
      isSubmitting = false;
      saveBtn.textContent = "Save Attendance";
    }
  });

  courseSelect.addEventListener("change", refreshRosterState);
  dateInput.addEventListener("change", refreshRosterState);

  historyCourseFilter.addEventListener("change", loadAndRenderHistory);
  historyDateFilter.addEventListener("change", loadAndRenderHistory);
  resetHistoryBtn.addEventListener("click", () => {
    historyCourseFilter.value = "all";
    historyDateFilter.value = "";
    loadAndRenderHistory();
  });

  historyContainer.addEventListener("click", event => {
    const btn = event.target.closest("[data-session-id]");
    if (!btn) return;
    openSessionDetail(btn.getAttribute("data-session-id"));
  });

  try {
    await initializeCourses();
    await Promise.all([refreshRosterState(), loadAndRenderHistory()]);
  } catch (error) {
    console.error(error);
    FacultyUI.showAlert(alertBox, error.message || "Unable to initialize attendance page.", "error");
  }
});

