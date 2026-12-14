document.addEventListener("DOMContentLoaded", function () {

    // Page Images
    const pageImages = {
        "index.html": {
            image: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200",
            title: "Welcome to Student Dashboard"
        },

        "attendance.html": {
            image: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=1200",
            title: "Student Attendance"
        },

        "assignments.html": {
            image: "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=1200",
            title: "Student Assignments"
        },

        "marks.html": {
            image: "https://images.unsplash.com/photo-1434626881859-194d67b2b86f?w=1200",
            title: "Student Examination Results"
        },

        "profile.html": {
            image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400",
            title: "Student Profile"
        }
    };

    // Get Current Page
    let currentPage = window.location.pathname.split("/").pop();

    let page = pageImages[currentPage];

    // Display Page Image
    let container = document.querySelector("main");

    if (page && container) {

        let imageSection = document.createElement("div");

        imageSection.className = "js-image-section";

        let heading = document.createElement("h2");
        heading.textContent = page.title;

        let image = document.createElement("img");
        image.src = page.image;
        image.alt = page.title;
        image.className = "js-page-image";

        image.onerror = function () {
            imageSection.style.display = "none";
        };

        imageSection.appendChild(heading);
        imageSection.appendChild(image);

        container.insertBefore(imageSection, container.firstChild);
    }

    // Welcome Message
    console.log("Student Portal Loaded Successfully!");

});


// Welcome Button
function welcomeStudent() {
    alert("Welcome to Student Portal!");
}


// Attendance
function showAttendance() {
    alert("Attendance: 95%\nPresent: 95 Days\nAbsent: 5 Days");
}


// Assignments
function showAssignments() {
    alert("HTML Project: Pending\nJava Programming: Completed\nDatabase Project: Pending");
}


// Marks
function showMarks() {
    alert("Total Marks: 450/500\nPercentage: 90%\nGrade: A+");
}


// Profile
function showMessage() {
    alert("Welcome to Student Profile!");
}


// Logout
function logoutStudent() {
    if (confirm("Are you sure you want to logout?")) {
        window.location.href = "index.html";
    }
}