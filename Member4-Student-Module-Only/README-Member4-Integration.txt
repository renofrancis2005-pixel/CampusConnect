Member 4 Student Module files only

Copy the folders into the root of the existing CampusConnect repository, preserving existing files:
- student/ (dashboard, assignments, attendance, marks, profile)
- css/student.css
- js/student.js

The HTML pages use ../css/student.css and ../js/student.js where applicable. They load the existing CampusConnect ../js/auth.js and protect pages for the student role. Do not replace login.html, data/data.json, admin/, faculty/, or shared authentication files.

Open login.html with VS Code Live Server to test. Use the existing demo student credentials configured in data/data.json.
