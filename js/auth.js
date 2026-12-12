/* CampusConnect demo frontend authentication.
   IMPORTANT: This is not secure production authentication. */
const DATA_KEY = "campusConnectData";
const USER_KEY = "campusConnectUser";
const DASHBOARDS = {
  admin: "admin/dashboard.html",
  faculty: "faculty/dashboard.html",
  student: "student/dashboard.html"
};

async function loadAppData() {
  const cached = localStorage.getItem(DATA_KEY);
  if (cached) return JSON.parse(cached);

  const dataUrl = document.body.dataset.dataUrl || "data/data.json";
  const response = await fetch(dataUrl);
  if (!response.ok) throw new Error("Unable to load demo data.");
  const data = await response.json();
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
  return data;
}

function getCurrentUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

async function loginUser(email, password) {
  const data = await loadAppData();
  const account = (data.users || []).find(user =>
    user.email.toLowerCase() === email.trim().toLowerCase() &&
    user.password === password
  );

  if (!account) return { success: false, message: "Incorrect email or password." };
  if (!DASHBOARDS[account.role]) return { success: false, message: "Invalid user role." };

  const sessionUser = {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role
  };
  localStorage.setItem(USER_KEY, JSON.stringify(sessionUser));
  return { success: true, dashboard: DASHBOARDS[account.role] };
}

function getLoginPath() {
  return document.body.dataset.loginUrl || "../login.html";
}

function getAccessDeniedPath() {
  return document.body.dataset.accessDeniedUrl || "../access-denied.html";
}

function logoutUser() {
  localStorage.removeItem(USER_KEY);
  window.location.href = getLoginPath();
}

function checkRole(allowedRoles) {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = getLoginPath();
    return false;
  }
  if (!allowedRoles.includes(user.role)) {
    window.location.href = getAccessDeniedPath();
    return false;
  }
  return true;
}

function protectPage() {
  const required = document.body.dataset.requiredRole;
  if (!required) return true;
  return checkRole(required.split(",").map(role => role.trim()));
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const message = document.getElementById("loginMessage");
    const button = document.getElementById("loginButton");

    button.disabled = true;
    button.textContent = "Checking...";
    message.textContent = "";
    message.className = "login-message";

    try {
      const result = await loginUser(email, password);
      if (result.success) {
        message.textContent = "Login successful. Redirecting...";
        message.classList.add("success");
        window.location.href = result.dashboard;
      } else {
        message.textContent = result.message;
        message.classList.add("error");
        button.disabled = false;
        button.textContent = "Login to CampusConnect";
      }
    } catch (error) {
      console.error(error);
      message.textContent = "Could not load demo accounts. Please use VS Code Live Server.";
      message.classList.add("error");
      button.disabled = false;
      button.textContent = "Login to CampusConnect";
    }
  });
}
