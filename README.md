# CampusConnect – Member 1 Frontend

## Run in VS Code
1. Extract this ZIP file.
2. Open the extracted `CampusConnect_Member1` folder in VS Code.
3. Install the **Live Server** extension.
4. Right-click `index.html` and choose **Open with Live Server**.
5. Click Login and use one of the demo accounts below.

## Demo accounts
- Admin: admin@campus.com / admin123
- Faculty: faculty@campus.com / faculty123
- Student: student@campus.com / student123

## Important integration note
This package is the Member 1 common system and login frontend. The dashboard URLs are integration targets:
- `admin/dashboard.html`
- `faculty/dashboard.html`
- `student/dashboard.html`

Those role modules must be created by the other team members. Until then, login validation and the session can be tested, but the redirects will lead to pages that are not yet present.

For dashboard pages, load shared files with paths relative to the nested page:
```html
<link rel="stylesheet" href="../css/style.css">
<link rel="stylesheet" href="../css/responsive.css">
<body data-required-role="admin"
      data-data-url="../data/data.json"
      data-login-url="../login.html"
      data-access-denied-url="../access-denied.html">
<div id="app-header"></div>
<div class="app-layout">
  <aside id="app-sidebar" class="app-sidebar"></aside>
  <main class="app-main"><!-- your module content --></main>
</div>
<script src="../js/auth.js"></script>
<script src="../js/navigation.js"></script>
```
Change `admin` to `faculty` or `student` for the other roles.

## Security note
This is a frontend-only demo. Passwords in JSON and role checks in browser JavaScript/localStorage are not secure. A real system needs server-side authentication, authorization and password hashing. Do not use real credentials.

## Team integration
Merge this sample `data/data.json` with the team's shared data structure; do not overwrite teammates' records. Agree on dashboard filenames and shared navigation links before integration.
