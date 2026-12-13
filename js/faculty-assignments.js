/* CampusConnect — Assignment Management Page Script */
document.addEventListener("DOMContentLoaded", async () => {
  const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!user || user.role !== "faculty") return;

  FacultyUI.renderDemoNotice();

  const alertBox = document.getElementById("assignmentsAlert");
  const form = document.getElementById("assignmentForm");
  const titleInput = document.getElementById("asgTitle");
  const courseSelect = document.getElementById("asgCourse");
  const deadlineInput = document.getElementById("asgDeadline");
  const maxMarksInput = document.getElementById("asgMaxMarks");
  const descriptionInput = document.getElementById("asgDescription");
  const submitBtn = document.getElementById("createAssignmentBtn");

  const titleError = document.getElementById("asgTitleError");
  const courseError = document.getElementById("asgCourseError");
  const deadlineError = document.getElementById("asgDeadlineError");
  const maxMarksError = document.getElementById("asgMaxMarksError");
  const descriptionError = document.getElementById("asgDescriptionError");

  const searchInput = document.getElementById("assignmentSearch");
  const courseFilter = document.getElementById("assignmentCourseFilter");
  const assignmentsList = document.getElementById("assignmentsList");

  let isSubmitting = false;

  function clearFieldErrors() {
    titleError.textContent = "";
    courseError.textContent = "";
    deadlineError.textContent = "";
    maxMarksError.textContent = "";
    descriptionError.textContent = "";
  }

  function validateForm() {
    clearFieldErrors();
    let valid = true;

    if (titleInput.value.trim().length < 3) {
      titleError.textContent = "Enter a title of at least 3 characters.";
      valid = false;
    }
    if (!courseSelect.value) {
      courseError.textContent = "Please select a course.";
      valid = false;
    }
    if (!deadlineInput.value || Number.isNaN(new Date(deadlineInput.value).getTime())) {
      deadlineError.textContent = "Please choose a valid deadline date and time.";
      valid = false;
    }
    const marks = Number(maxMarksInput.value);
    if (!Number.isFinite(marks) || marks < 1 || marks > 1000) {
      maxMarksError.textContent = "Marks must be between 1 and 1000.";
      valid = false;
    }
    if (descriptionInput.value.trim().length < 10) {
      descriptionError.textContent = "Provide instructions of at least 10 characters.";
      valid = false;
    }

    return valid;
  }

  async function populateCourses() {
    const { courses } = await FacultyAPI.getCourses();
    courses.forEach(course => {
      const opt1 = document.createElement("option");
      opt1.value = course.id;
      opt1.textContent = `${course.code} — ${course.title}`;
      courseSelect.appendChild(opt1);

      const opt2 = document.createElement("option");
      opt2.value = course.id;
      opt2.textContent = `${course.code} — ${course.title}`;
      courseFilter.appendChild(opt2);
    });

    const preselectedCourse = FacultyUI.getQueryParam("courseId");
    if (preselectedCourse && courses.some(c => c.id === preselectedCourse)) {
      courseSelect.value = preselectedCourse;
      courseFilter.value = preselectedCourse;
    }
  }

  async function loadAndRenderAssignments() {
    try {
      const assignments = await FacultyAPI.getAssignments({
        courseId: courseFilter.value,
        search: searchInput.value
      });

      if (assignments.length === 0) {
        const hasFilters = courseFilter.value !== "all" || searchInput.value.trim() !== "";
        assignmentsList.innerHTML = FacultyUI.renderEmptyState({
          icon: "📝",
          title: hasFilters ? "No Matching Assignments" : "No Assignments Created Yet",
          description: hasFilters
            ? "No assignments matched your current search or course filter."
            : "Create your first course assignment using the form on the left."
        });
        return;
      }

      const now = Date.now();
      assignmentsList.innerHTML = assignments
        .map(asg => {
          const isPast = new Date(asg.deadline).getTime() < now;
          const received = asg.submittedCount + asg.lateCount;
          const pct = asg.totalEnrolled > 0 ? Math.round((received / asg.totalEnrolled) * 100) : 0;

          return `
            <article class="fc-list-item">
              <div class="fc-list-item-header">
                <div>
                  <span class="fc-course-code">${FacultyUI.safeHtml(asg.courseCode)} • ${FacultyUI.safeHtml(asg.courseTitle)}</span>
                  <h3>${FacultyUI.safeHtml(asg.title)}</h3>
                </div>
                <span class="fc-badge ${isPast ? "fc-badge-neutral" : "fc-badge-success"}">
                  ${isPast ? "Past Deadline" : "Open"}
                </span>
              </div>

              <p>${FacultyUI.safeHtml(asg.description)}</p>

              <div class="fc-list-meta">
                <span><strong>Deadline:</strong> ${FacultyUI.safeHtml(FacultyUI.formatDateTime(asg.deadline))}</span>
                <span>•</span>
                <span><strong>Max Marks:</strong> ${asg.maxMarks}</span>
                <span>•</span>
                <span><strong>Created:</strong> ${FacultyUI.safeHtml(FacultyUI.formatDate(asg.createdAt))}</span>
              </div>

              <div style="margin-top: 12px;">
                <div class="fc-att-counts">
                  <span class="fc-badge fc-badge-success">Submitted: ${asg.submittedCount}</span>
                  <span class="fc-badge fc-badge-warning">Late: ${asg.lateCount}</span>
                  <span class="fc-badge fc-badge-info">Pending: ${asg.pendingCount}</span>
                  <span class="fc-subtext">(${received}/${asg.totalEnrolled} received • ${pct}%)</span>
                </div>
                <div class="fc-progress-bar" aria-hidden="true">
                  <div class="fc-progress-fill" style="width: ${pct}%"></div>
                </div>
              </div>

              <div class="fc-card-actions" style="margin-top: 12px;">
                <a href="submissions.html?assignmentId=${encodeURIComponent(asg.id)}" class="fc-btn fc-btn-primary fc-btn-sm">
                  View Submissions (${received}/${asg.totalEnrolled})
                </a>
              </div>
            </article>
          `;
        })
        .join("");
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Failed to load assignments.", "error");
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!validateForm()) return;

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Creating...";

    try {
      const created = await FacultyAPI.createAssignment({
        title: titleInput.value,
        courseId: courseSelect.value,
        deadline: deadlineInput.value,
        maxMarks: maxMarksInput.value,
        description: descriptionInput.value
      });

      form.reset();
      maxMarksInput.value = "100";
      clearFieldErrors();
      FacultyUI.showAlert(
        alertBox,
        `Assignment "${created.title}" published successfully. Pending submission tracking initialized for enrolled students.`,
        "success"
      );
      await loadAndRenderAssignments();
    } catch (error) {
      console.error(error);
      FacultyUI.showAlert(alertBox, error.message || "Unable to create assignment.", "error");
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Create Assignment";
    }
  });

  form.addEventListener("reset", () => {
    setTimeout(clearFieldErrors, 0);
  });

  searchInput.addEventListener("input", loadAndRenderAssignments);
  courseFilter.addEventListener("change", loadAndRenderAssignments);

  try {
    await populateCourses();
    await loadAndRenderAssignments();
  } catch (error) {
    console.error(error);
    FacultyUI.showAlert(alertBox, error.message || "Unable to initialize assignments page.", "error");
  }
});

