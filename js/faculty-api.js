/* CampusConnect — Faculty Module Centralized API Service (Integrated with Member 1 auth.js)
   ========================================================================
   BACKEND INTEGRATION GUIDE:
   - Currently runs in DEMO MODE ("demo"), reusing Member 1's `loadAppData()`
     and `DATA_KEY` ("campusConnectData") and hydrating Member 3's faculty
     collections from `../data/member3-sample-data.json`.
   - Browser `localStorage` is NOT a real backend. It is used strictly as a
     temporary client-side store for demonstration purposes.
   - To connect the backend developer's REST API:
     1. Set `API_CONFIG.mode = "api"` and configure `API_CONFIG.baseUrl`.
     2. Replace or switch the demo store branches inside each `FacultyAPI`
        method to call `apiRequest(...)` with the documented endpoint.
     3. Keep the returned Promise shapes identical so all UI scripts work
        without modification.
   ======================================================================== */
(function (global) {
  "use strict";

  const API_CONFIG = {
    mode: "demo", // "demo" (localStorage + member3-sample-data.json) | "api" (real backend REST)
    baseUrl: "/api/v1",
    sampleDataUrl: "../data/member3-sample-data.json",
    demoBannerText:
      "Demo Mode: Using sample data from member3-sample-data.json with temporary browser storage. Ready for backend API integration."
  };

  const REQUIRED_COLLECTIONS = [
    "students",
    "courses",
    "attendance",
    "assignments",
    "submissions",
    "announcements"
  ];

  function createError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getStorageKey() {
    return typeof DATA_KEY !== "undefined" ? DATA_KEY : "campusConnectData";
  }

  function getDataUrl() {
    return (document.body && document.body.dataset && document.body.dataset.dataUrl) || "../data/data.json";
  }

  /**
   * Loads Member 1's shared `campusConnectData` store via `loadAppData()`
   * and hydrates missing Member 3 faculty collections from `member3-sample-data.json`
   * without overwriting Member 1's `users` or teammates' records.
   */
  async function loadStore() {
    let store = null;

    if (typeof loadAppData === "function") {
      store = await loadAppData();
    } else {
      const raw = localStorage.getItem(getStorageKey());
      if (raw) {
        store = JSON.parse(raw);
      } else {
        const res = await fetch(getDataUrl());
        if (!res.ok) throw createError("LOAD_FAILED", "Unable to load campus data.");
        store = await res.json();
        localStorage.setItem(getStorageKey(), JSON.stringify(store));
      }
    }

    const missingKeys = REQUIRED_COLLECTIONS.filter(key => !Array.isArray(store[key]));
    if (missingKeys.length > 0) {
      let seed = null;
      const sampleRes = await fetch(API_CONFIG.sampleDataUrl).catch(() => null);
      if (sampleRes && sampleRes.ok) {
        seed = await sampleRes.json();
      } else {
        const res = await fetch(getDataUrl());
        if (!res.ok) throw createError("LOAD_FAILED", "Unable to hydrate faculty module data.");
        seed = await res.json();
      }
      missingKeys.forEach(key => {
        store[key] = Array.isArray(seed[key]) ? seed[key] : [];
      });
      saveStore(store);
    }

    return store;
  }

  function saveStore(store) {
    localStorage.setItem(getStorageKey(), JSON.stringify(store));
  }

  function getAuthenticatedFaculty() {
    const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
    if (!user || user.role !== "faculty") {
      throw createError("UNAUTHORIZED", "Faculty authentication is required.");
    }
    return user;
  }

  /**
   * Future REST helper for backend integration.
   * Example: await apiRequest("/faculty/courses", { method: "GET" })
   */
  async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw createError(payload.code || "API_ERROR", payload.message || "Request failed.");
    }
    return payload;
  }

  function generateId(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  }

  function formatTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function computeCourseAttendanceRate(courseId, attendanceList) {
    const sessions = attendanceList.filter(a => a.courseId === courseId);
    if (sessions.length === 0) return null;
    let totalMarks = 0;
    let presentMarks = 0;
    sessions.forEach(session => {
      (session.records || []).forEach(rec => {
        totalMarks += 1;
        if (rec.status === "Present") presentMarks += 1;
      });
    });
    return totalMarks > 0 ? Math.round((presentMarks / totalMarks) * 100) : null;
  }

  const FacultyAPI = {
    config: API_CONFIG,
    apiRequest,
    formatTodayISO,

    /**
     * GET /api/v1/faculty/:facultyId/dashboard
     * Returns dashboard metrics, assigned courses, recent announcements, and submission overview.
     */
    async getDashboardSummary() {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const assignedCourses = store.courses.filter(c => c.facultyId === user.id);
      const courseIds = new Set(assignedCourses.map(c => c.id));
      const uniqueStudentIds = new Set();
      assignedCourses.forEach(c => (c.studentIds || []).forEach(sid => uniqueStudentIds.add(sid)));

      const facultyAssignments = store.assignments.filter(
        a => a.facultyId === user.id || courseIds.has(a.courseId)
      );
      const assignmentIds = new Set(facultyAssignments.map(a => a.id));

      const relevantSubmissions = store.submissions.filter(s => assignmentIds.has(s.assignmentId));
      const submissionCounts = {
        total: relevantSubmissions.length,
        submitted: relevantSubmissions.filter(s => s.status === "Submitted").length,
        late: relevantSubmissions.filter(s => s.status === "Late").length,
        pending: relevantSubmissions.filter(s => s.status === "Pending").length
      };

      const visibleAnnouncements = store.announcements
        .filter(a => a.authorId === user.id || a.audienceType === "all" || a.audienceType === "faculty" || courseIds.has(a.courseId))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const enrichedCourses = assignedCourses.map(course => ({
        ...clone(course),
        enrolledCount: (course.studentIds || []).length,
        assignmentCount: facultyAssignments.filter(a => a.courseId === course.id).length,
        attendanceRate: computeCourseAttendanceRate(course.id, store.attendance)
      }));

      return {
        faculty: clone(user),
        stats: {
          totalCourses: assignedCourses.length,
          totalStudents: uniqueStudentIds.size,
          totalAssignments: facultyAssignments.length,
          totalAnnouncements: visibleAnnouncements.length
        },
        assignedCourses: enrichedCourses,
        recentAnnouncements: clone(visibleAnnouncements.slice(0, 4)),
        submissionOverview: submissionCounts
      };
    },

    /**
     * GET /api/v1/faculty/:facultyId/courses
     * Returns assigned courses with optional search, department, and semester filters.
     */
    async getCourses(filters = {}) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const assigned = store.courses.filter(c => c.facultyId === user.id);
      const departments = [...new Set(assigned.map(c => c.department))].sort();
      const semesters = [...new Set(assigned.map(c => c.semester))].sort();

      let list = assigned.map(course => ({
        ...clone(course),
        enrolledCount: (course.studentIds || []).length,
        assignmentCount: store.assignments.filter(a => a.courseId === course.id).length,
        attendanceSessionsCount: store.attendance.filter(a => a.courseId === course.id).length,
        attendanceRate: computeCourseAttendanceRate(course.id, store.attendance)
      }));

      const q = (filters.search || "").trim().toLowerCase();
      if (q) {
        list = list.filter(c =>
          c.code.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.department.toLowerCase().includes(q) ||
          c.room.toLowerCase().includes(q)
        );
      }

      if (filters.department && filters.department !== "all") {
        list = list.filter(c => c.department === filters.department);
      }

      if (filters.semester && filters.semester !== "all") {
        list = list.filter(c => c.semester === filters.semester);
      }

      return {
        courses: list,
        meta: { departments, semesters, totalAssigned: assigned.length }
      };
    },

    /**
     * GET /api/v1/courses/:courseId
     * Returns detailed course info including enrolled student roster and assignments.
     */
    async getCourseDetails(courseId) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const course = store.courses.find(c => c.id === courseId && c.facultyId === user.id);
      if (!course) {
        throw createError("NOT_FOUND", "Course not found or not assigned to your account.");
      }

      const studentMap = new Map(store.students.map(s => [s.id, s]));
      const courseSessions = store.attendance.filter(a => a.courseId === course.id);

      const students = (course.studentIds || [])
        .map(sid => studentMap.get(sid))
        .filter(Boolean)
        .map(student => {
          let sessionsCount = 0;
          let presentCount = 0;
          courseSessions.forEach(session => {
            const entry = (session.records || []).find(r => r.studentId === student.id);
            if (entry) {
              sessionsCount += 1;
              if (entry.status === "Present") presentCount += 1;
            }
          });
          return {
            ...clone(student),
            attendanceRate: sessionsCount > 0 ? Math.round((presentCount / sessionsCount) * 100) : null,
            sessionsRecorded: sessionsCount
          };
        })
        .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));

      const assignments = store.assignments
        .filter(a => a.courseId === course.id)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map(a => clone(a));

      return {
        course: {
          ...clone(course),
          enrolledCount: students.length,
          attendanceRate: computeCourseAttendanceRate(course.id, store.attendance)
        },
        students,
        assignments
      };
    },

    /**
     * GET /api/v1/courses/:courseId/students
     * Returns enrolled students for a faculty-assigned course.
     */
    async getCourseStudents(courseId) {
      const details = await this.getCourseDetails(courseId);
      return details.students;
    },

    /**
     * GET /api/v1/attendance?courseId=...&date=...
     * Checks whether attendance already exists for a course and date.
     */
    async getAttendanceByCourseAndDate(courseId, date) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const course = store.courses.find(c => c.id === courseId && c.facultyId === user.id);
      if (!course) {
        throw createError("NOT_FOUND", "Selected course was not found.");
      }

      const existing = store.attendance.find(a => a.courseId === courseId && a.date === date);
      return existing ? clone(existing) : null;
    },

    /**
     * GET /api/v1/attendance/history
     * Returns attendance history for the faculty's assigned courses.
     */
    async getAttendanceHistory(filters = {}) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const assignedCourses = store.courses.filter(c => c.facultyId === user.id);
      const courseMap = new Map(assignedCourses.map(c => [c.id, c]));
      const studentMap = new Map(store.students.map(s => [s.id, s]));

      let sessions = store.attendance
        .filter(a => courseMap.has(a.courseId))
        .map(session => {
          const course = courseMap.get(session.courseId);
          const detailedRecords = (session.records || []).map(rec => {
            const student = studentMap.get(rec.studentId);
            return {
              studentId: rec.studentId,
              rollNumber: student ? student.rollNumber : `ID-${rec.studentId}`,
              studentName: student ? student.name : "Unknown Student",
              email: student ? student.email : "",
              status: rec.status
            };
          });
          const presentCount = detailedRecords.filter(r => r.status === "Present").length;
          const totalCount = detailedRecords.length;
          const absentCount = totalCount - presentCount;

          return {
            id: session.id,
            courseId: session.courseId,
            courseCode: course.code,
            courseTitle: course.title,
            date: session.date,
            recordedAt: session.recordedAt,
            presentCount,
            absentCount,
            totalCount,
            percentage: totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0,
            records: detailedRecords
          };
        });

      if (filters.courseId && filters.courseId !== "all") {
        sessions = sessions.filter(s => s.courseId === filters.courseId);
      }

      if (filters.date) {
        sessions = sessions.filter(s => s.date === filters.date);
      }

      sessions.sort((a, b) => b.date.localeCompare(a.date) || new Date(b.recordedAt) - new Date(a.recordedAt));
      return sessions;
    },

    /**
     * POST /api/v1/attendance
     * Saves attendance for a course and date; rejects duplicate (courseId, date).
     */
    async saveAttendance(payload) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const courseId = String(payload.courseId || "").trim();
      const date = String(payload.date || "").trim();
      const records = Array.isArray(payload.records) ? payload.records : [];

      if (!courseId) throw createError("VALIDATION_ERROR", "Please select a course.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw createError("VALIDATION_ERROR", "Please select a valid attendance date.");
      }
      if (date > formatTodayISO()) {
        throw createError("VALIDATION_ERROR", "Attendance cannot be recorded for a future date.");
      }

      const course = store.courses.find(c => c.id === courseId && c.facultyId === user.id);
      if (!course) {
        throw createError("NOT_FOUND", "Selected course is not assigned to you.");
      }

      const duplicate = store.attendance.find(a => a.courseId === courseId && a.date === date);
      if (duplicate) {
        throw createError(
          "DUPLICATE_ATTENDANCE",
          `Attendance for ${course.code} on ${date} has already been recorded. Duplicate entries are not permitted.`
        );
      }

      const enrolledIds = new Set(course.studentIds || []);
      if (enrolledIds.size === 0) {
        throw createError("VALIDATION_ERROR", "This course has no enrolled students.");
      }

      const normalizedRecords = [];
      const seenStudentIds = new Set();
      for (const entry of records) {
        const sid = Number(entry.studentId);
        if (!enrolledIds.has(sid) || seenStudentIds.has(sid)) continue;
        if (entry.status !== "Present" && entry.status !== "Absent") {
          throw createError("VALIDATION_ERROR", "Every student must be marked Present or Absent.");
        }
        seenStudentIds.add(sid);
        normalizedRecords.push({ studentId: sid, status: entry.status });
      }

      if (normalizedRecords.length !== enrolledIds.size) {
        throw createError("VALIDATION_ERROR", "Please mark Present or Absent for every enrolled student.");
      }

      const newSession = {
        id: `ATT-${date.replace(/-/g, "")}-${course.code}`,
        courseId,
        date,
        facultyId: user.id,
        recordedAt: new Date().toISOString(),
        records: normalizedRecords
      };

      store.attendance.push(newSession);
      saveStore(store);
      return clone(newSession);
    },

    /**
     * GET /api/v1/assignments?courseId=...&search=...
     * Returns assignments for courses assigned to the faculty member with submission stats.
     */
    async getAssignments(filters = {}) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const assignedCourses = store.courses.filter(c => c.facultyId === user.id);
      const courseMap = new Map(assignedCourses.map(c => [c.id, c]));

      let list = store.assignments
        .filter(a => a.facultyId === user.id || courseMap.has(a.courseId))
        .map(assignment => {
          const course = courseMap.get(assignment.courseId);
          const subs = store.submissions.filter(s => s.assignmentId === assignment.id);
          const submittedCount = subs.filter(s => s.status === "Submitted").length;
          const lateCount = subs.filter(s => s.status === "Late").length;
          const pendingCount = subs.filter(s => s.status === "Pending").length;
          const totalEnrolled = subs.length > 0 ? subs.length : (course ? (course.studentIds || []).length : 0);

          return {
            ...clone(assignment),
            courseCode: course ? course.code : assignment.courseId,
            courseTitle: course ? course.title : "Unknown Course",
            totalEnrolled,
            submittedCount,
            lateCount,
            pendingCount
          };
        });

      if (filters.courseId && filters.courseId !== "all") {
        list = list.filter(a => a.courseId === filters.courseId);
      }

      const q = (filters.search || "").trim().toLowerCase();
      if (q) {
        list = list.filter(a =>
          a.title.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.courseCode.toLowerCase().includes(q) ||
          a.courseTitle.toLowerCase().includes(q)
        );
      }

      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return list;
    },

    /**
     * POST /api/v1/assignments
     * Creates a new assignment and initializes Pending submission records for enrolled students.
     */
    async createAssignment(payload) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const title = String(payload.title || "").trim();
      const description = String(payload.description || "").trim();
      const courseId = String(payload.courseId || "").trim();
      const deadline = String(payload.deadline || "").trim();
      const maxMarks = Number(payload.maxMarks || 100);

      if (title.length < 3) {
        throw createError("VALIDATION_ERROR", "Assignment title must be at least 3 characters.");
      }
      if (description.length < 10) {
        throw createError("VALIDATION_ERROR", "Description must be at least 10 characters.");
      }
      if (!courseId) {
        throw createError("VALIDATION_ERROR", "Please select a course.");
      }
      if (!deadline || Number.isNaN(new Date(deadline).getTime())) {
        throw createError("VALIDATION_ERROR", "Please provide a valid submission deadline.");
      }
      if (!Number.isFinite(maxMarks) || maxMarks <= 0 || maxMarks > 1000) {
        throw createError("VALIDATION_ERROR", "Maximum marks must be between 1 and 1000.");
      }

      const course = store.courses.find(c => c.id === courseId && c.facultyId === user.id);
      if (!course) {
        throw createError("NOT_FOUND", "Selected course is not assigned to you.");
      }

      const duplicate = store.assignments.find(
        a =>
          a.courseId === courseId &&
          a.title.trim().toLowerCase() === title.toLowerCase() &&
          a.deadline === deadline
      );
      if (duplicate) {
        throw createError(
          "DUPLICATE_ASSIGNMENT",
          "An assignment with the same title, course, and deadline already exists."
        );
      }

      const newAssignment = {
        id: generateId("ASG"),
        title,
        description,
        courseId,
        facultyId: user.id,
        deadline,
        maxMarks,
        createdAt: new Date().toISOString()
      };

      store.assignments.push(newAssignment);

      // Initialize Pending submission entries for enrolled students so submissions overview stays consistent.
      (course.studentIds || []).forEach(studentId => {
        store.submissions.push({
          id: generateId("SUB"),
          assignmentId: newAssignment.id,
          courseId,
          studentId,
          status: "Pending",
          submittedAt: null,
          fileName: null,
          remarks: ""
        });
      });

      saveStore(store);
      return clone(newAssignment);
    },

    /**
     * GET /api/v1/submissions?assignmentId=...&courseId=...&status=...&search=...
     * Returns student submissions joined with student, assignment, and course metadata.
     */
    async getSubmissions(filters = {}) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const assignedCourses = store.courses.filter(c => c.facultyId === user.id);
      const courseMap = new Map(assignedCourses.map(c => [c.id, c]));
      const studentMap = new Map(store.students.map(s => [s.id, s]));

      const facultyAssignments = store.assignments.filter(
        a => a.facultyId === user.id || courseMap.has(a.courseId)
      );
      const assignmentMap = new Map(facultyAssignments.map(a => [a.id, a]));

      let list = store.submissions
        .filter(sub => assignmentMap.has(sub.assignmentId))
        .map(sub => {
          const assignment = assignmentMap.get(sub.assignmentId);
          const course = courseMap.get(assignment.courseId);
          const student = studentMap.get(sub.studentId);

          return {
            ...clone(sub),
            studentName: student ? student.name : "Unknown Student",
            rollNumber: student ? student.rollNumber : `ID-${sub.studentId}`,
            studentEmail: student ? student.email : "",
            assignmentTitle: assignment.title,
            deadline: assignment.deadline,
            maxMarks: assignment.maxMarks,
            courseId: assignment.courseId,
            courseCode: course ? course.code : assignment.courseId,
            courseTitle: course ? course.title : "Unknown Course"
          };
        });

      if (filters.assignmentId && filters.assignmentId !== "all") {
        list = list.filter(item => item.assignmentId === filters.assignmentId);
      }

      if (filters.courseId && filters.courseId !== "all") {
        list = list.filter(item => item.courseId === filters.courseId);
      }

      const summary = {
        total: list.length,
        submitted: list.filter(item => item.status === "Submitted").length,
        late: list.filter(item => item.status === "Late").length,
        pending: list.filter(item => item.status === "Pending").length
      };
      summary.completionRate =
        summary.total > 0
          ? Math.round(((summary.submitted + summary.late) / summary.total) * 100)
          : 0;

      if (filters.status && filters.status !== "all") {
        list = list.filter(item => item.status === filters.status);
      }

      const q = (filters.search || "").trim().toLowerCase();
      if (q) {
        list = list.filter(item =>
          item.studentName.toLowerCase().includes(q) ||
          item.rollNumber.toLowerCase().includes(q) ||
          item.assignmentTitle.toLowerCase().includes(q) ||
          item.courseCode.toLowerCase().includes(q)
        );
      }

      const statusOrder = { Late: 0, Submitted: 1, Pending: 2 };
      list.sort((a, b) => {
        if (a.submittedAt && b.submittedAt) {
          return new Date(b.submittedAt) - new Date(a.submittedAt);
        }
        return (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9) || a.rollNumber.localeCompare(b.rollNumber);
      });

      return {
        submissions: list,
        summary,
        assignments: clone(facultyAssignments),
        courses: clone(assignedCourses)
      };
    },

    /**
     * GET /api/v1/announcements?audience=...&search=...
     * Returns published announcements visible to the faculty member.
     */
    async getAnnouncements(filters = {}) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const assignedCourses = store.courses.filter(c => c.facultyId === user.id);
      const courseIds = new Set(assignedCourses.map(c => c.id));

      let list = store.announcements
        .filter(a => a.authorId === user.id || a.audienceType === "all" || a.audienceType === "faculty" || courseIds.has(a.courseId))
        .map(a => ({
          ...clone(a),
          canDelete: a.authorId === user.id
        }));

      if (filters.audience && filters.audience !== "all") {
        if (filters.audience === "mine") {
          list = list.filter(a => a.authorId === user.id);
        } else if (filters.audience.startsWith("course:")) {
          const cid = filters.audience.slice("course:".length);
          list = list.filter(a => a.audienceType === "course" && a.courseId === cid);
        } else {
          list = list.filter(a => a.audienceType === filters.audience);
        }
      }

      const q = (filters.search || "").trim().toLowerCase();
      if (q) {
        list = list.filter(a =>
          a.title.toLowerCase().includes(q) ||
          a.message.toLowerCase().includes(q) ||
          a.audienceLabel.toLowerCase().includes(q) ||
          a.authorName.toLowerCase().includes(q)
        );
      }

      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return list;
    },

    /**
     * POST /api/v1/announcements
     * Publishes a new announcement with intended audience.
     */
    async createAnnouncement(payload) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const title = String(payload.title || "").trim();
      const message = String(payload.message || "").trim();
      const audienceValue = String(payload.audience || "").trim();

      if (title.length < 3) {
        throw createError("VALIDATION_ERROR", "Announcement title must be at least 3 characters.");
      }
      if (message.length < 10) {
        throw createError("VALIDATION_ERROR", "Announcement message must be at least 10 characters.");
      }
      if (!audienceValue) {
        throw createError("VALIDATION_ERROR", "Please select an intended audience.");
      }

      let audienceType = audienceValue;
      let courseId = null;
      let audienceLabel = "";

      if (audienceValue === "all") {
        audienceLabel = "All Students & Faculty";
      } else if (audienceValue === "students") {
        audienceLabel = "All Students";
      } else if (audienceValue === "faculty") {
        audienceLabel = "Faculty Only";
      } else if (audienceValue.startsWith("course:")) {
        audienceType = "course";
        courseId = audienceValue.slice("course:".length);
        const course = store.courses.find(c => c.id === courseId && c.facultyId === user.id);
        if (!course) {
          throw createError("NOT_FOUND", "Selected audience course is not assigned to you.");
        }
        audienceLabel = `${course.code} - ${course.title}`;
      } else {
        throw createError("VALIDATION_ERROR", "Invalid audience selection.");
      }

      const duplicate = store.announcements.find(
        a =>
          a.authorId === user.id &&
          a.title.trim().toLowerCase() === title.toLowerCase() &&
          a.message.trim().toLowerCase() === message.toLowerCase() &&
          a.audienceLabel === audienceLabel
      );
      if (duplicate) {
        throw createError(
          "DUPLICATE_ANNOUNCEMENT",
          "An identical announcement has already been published for this audience."
        );
      }

      const newAnnouncement = {
        id: generateId("ANN"),
        title,
        message,
        audienceType,
        audienceLabel,
        courseId,
        authorId: user.id,
        authorName: user.name,
        authorRole: user.role,
        createdAt: new Date().toISOString()
      };

      store.announcements.push(newAnnouncement);
      saveStore(store);

      return {
        ...clone(newAnnouncement),
        canDelete: true
      };
    },

    /**
     * DELETE /api/v1/announcements/:id
     * Deletes an announcement owned by the logged-in faculty member.
     */
    async deleteAnnouncement(announcementId) {
      const user = getAuthenticatedFaculty();
      const store = await loadStore();

      const index = store.announcements.findIndex(a => a.id === announcementId);
      if (index === -1) {
        throw createError("NOT_FOUND", "Announcement not found.");
      }

      if (store.announcements[index].authorId !== user.id) {
        throw createError("FORBIDDEN", "You can only delete announcements that you created.");
      }

      store.announcements.splice(index, 1);
      saveStore(store);
      return { deletedId: announcementId };
    }
  };

  global.FacultyAPI = FacultyAPI;
})(window);

