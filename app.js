// app.js - shared code for the Student Course Registration System
// Everything is saved in localStorage so it works without a backend.

var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu"];

function load(key) { return JSON.parse(localStorage.getItem(key)); }
function save(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

// stops html injection when we print user text
function esc(text) {
    const d = document.createElement("div");
    d.textContent = text;
    return d.innerHTML;
}

function showMsg(text, ok, id) {
    const m = document.getElementById(id || "msg");
    if (!m) return;
    m.textContent = text;
    m.className = "msg " + (ok ? "ok" : "bad");
}

/* ---------------- sample data ---------------- */
function makeCourse(code, title, dept, credits, prereq, days, start, end, instructor, capacity, description) {
    return { code, title, dept, credits, prereq, days, start, end, instructor, capacity, description };
}

function initData(force) {
    if (!force && localStorage.getItem("courses")) return;

    save("courses", [
        makeCourse("CS101", "Introduction to Programming", "CS", 3, "None", ["Sun", "Tue"], "09:00", "10:30", "Dr. Hana Mostafa", 30, "Basics of programming using Python: variables, loops, functions and simple problem solving."),
        makeCourse("CS102", "Object Oriented Programming", "CS", 3, "CS101", ["Mon", "Wed"], "09:00", "10:30", "Dr. Karim Nabil", 30, "Classes, objects, inheritance and polymorphism using Java."),
        makeCourse("CS201", "Data Structures", "CS", 3, "CS102", ["Sun", "Tue"], "10:30", "12:00", "Dr. Mona Fathy", 25, "Arrays, linked lists, stacks, queues, trees and graphs with complexity analysis."),
        makeCourse("IS201", "Database Systems", "IS", 3, "CS101", ["Mon", "Wed"], "10:30", "12:00", "Dr. Tamer Salah", 25, "Relational model, ER diagrams, SQL queries and normalization."),
        makeCourse("IS301", "Systems Analysis and Design", "IS", 3, "IS201", ["Sun", "Tue"], "12:00", "13:30", "Dr. Laila Samir", 20, "Requirements gathering, UML diagrams and designing information systems."),
        makeCourse("IT201", "Computer Networks", "IT", 3, "None", ["Mon", "Wed"], "11:00", "12:30", "Dr. Ahmed Reda", 25, "OSI model, TCP/IP, routing, switching and basic network configuration."),
        makeCourse("CS301", "Operating Systems", "CS", 3, "CS201", ["Thu"], "09:00", "12:00", "Dr. Yasser Khaled", 25, "Processes, threads, scheduling, memory management and file systems."),
        makeCourse("IT101", "Web Development Basics", "IT", 2, "None", ["Sun", "Tue"], "09:00", "10:30", "Eng. Nour Ashraf", 2, "Building simple websites with HTML, CSS and JavaScript.")
    ]);

    save("students", [
        { id: "20240001", name: "Omar Hassan", email: "omar.hassan@cu.edu.eg", phone: "01012345678", major: "Information Systems", password: "1234", completed: ["CS101"] },
        { id: "20240002", name: "Sara Adel", email: "sara.adel@cu.edu.eg", phone: "01122334455", major: "Computer Science", password: "1234", completed: [] },
        { id: "20240003", name: "Youssef Ali", email: "youssef.ali@cu.edu.eg", phone: "01233445566", major: "Information Technology", password: "1234", completed: [] }
    ]);

    // IT101 starts with 2/2 seats taken so "Course Full" can be tested
    save("enrollments", [
        { studentId: "20240001", code: "IS201" },
        { studentId: "20240002", code: "IT101" },
        { studentId: "20240003", code: "IT101" }
    ]);

    save("history", [
        { studentId: "20240001", code: "CS102", status: "Confirmed", reason: "Registration successful", date: "9/1/2026, 10:05:00 AM" },
        { studentId: "20240001", code: "CS102", status: "Dropped", reason: "Dropped by student", date: "9/2/2026, 11:20:00 AM" },
        { studentId: "20240001", code: "IS201", status: "Confirmed", reason: "Registration successful", date: "9/2/2026, 11:25:00 AM" }
    ]);

    save("admin", { username: "admin", password: "admin123" });
    localStorage.removeItem("session");
}

/* ---------------- helper functions ---------------- */
function getSession() { return load("session"); }
function logout() { localStorage.removeItem("session"); location.href = "index.html"; }
function getCourse(code) { return load("courses").find(c => c.code === code); }
function getStudent(id) { return load("students").find(s => s.id === id); }
function enrolledCount(code) { return load("enrollments").filter(e => e.code === code).length; }
function seatsLeft(c) { return c.capacity - enrolledCount(c.code); }
function slot(c) { return c.days.join(", ") + " " + c.start + "-" + c.end; }

function studentCourses(id) {
    const codes = load("enrollments").filter(e => e.studentId === id).map(e => e.code);
    return load("courses").filter(c => codes.includes(c.code));
}

function badge(status) {
    return '<span class="badge ' + status.toLowerCase() + '">' + status + '</span>';
}

function addHistory(id, code, status, reason) {
    const h = load("history");
    h.push({ studentId: id, code: code, status: status, reason: reason, date: new Date().toLocaleString() });
    save("history", h);
}

// two courses clash if they share a day and the times overlap
function timeClash(a, b) {
    const sharedDay = a.days.some(d => b.days.includes(d));
    return sharedDay && a.start < b.end && b.start < a.end;
}

// FR-7 + FR-8: register with all the checks
function registerCourse(id, code) {
    const c = getCourse(code);
    const student = getStudent(id);
    const mine = studentCourses(id);
    let reason = "";

    if (mine.some(x => x.code === code)) {
        reason = "Already Registered";
    } else if (seatsLeft(c) <= 0) {
        reason = "Course Full";
    } else if (c.prereq !== "None" && !student.completed.includes(c.prereq)) {
        reason = "Missing Prerequisite (" + c.prereq + ")";
    } else {
        const clash = mine.find(x => timeClash(x, c));
        if (clash) reason = "Time Conflict with " + clash.code;
    }

    if (reason !== "") {
        addHistory(id, code, "Rejected", reason);
        return { ok: false, reason: reason };
    }

    const list = load("enrollments");
    list.push({ studentId: id, code: code });
    save("enrollments", list);
    addHistory(id, code, "Confirmed", "Registration successful");
    return { ok: true, reason: "Registration successful" };
}

// FR-9: drop (seats go up automatically because seats = capacity - enrolled)
function dropCourse(id, code, by) {
    const list = load("enrollments").filter(e => !(e.studentId === id && e.code === code));
    save("enrollments", list);
    addHistory(id, code, "Dropped", by === "admin" ? "Dropped by admin" : "Dropped by student");
}

function fillSelect(id, values, firstLabel) {
    document.getElementById(id).innerHTML = '<option value="">' + firstLabel + '</option>' +
        values.map(v => '<option value="' + v + '">' + v + '</option>').join("");
}

/* ---------------- page start ---------------- */
document.addEventListener("DOMContentLoaded", function () {
    initData(false);
    const page = document.body.dataset.page;
    const s = getSession();
    const role = s ? s.role : "guest";

    // protect pages
    if (page !== "index") {
        if (!s) { location.href = "index.html"; return; }
        if (page === "admin" && role !== "admin") { location.href = "dashboard.html"; return; }
        if (page !== "admin" && role === "admin") { location.href = "admin.html"; return; }
    }

    // hide nav items that this role should not see
    document.querySelectorAll("[data-role]").forEach(function (el) {
        if (!el.dataset.role.split(" ").includes(role)) el.style.display = "none";
    });

    document.querySelectorAll(".logout-link").forEach(function (a) {
        a.addEventListener("click", function (e) { e.preventDefault(); logout(); });
    });

    document.getElementById("reset-demo").addEventListener("click", function () {
        if (confirm("Reset all data back to the demo data?")) {
            initData(true);
            location.href = "index.html";
        }
    });

    const pages = {
        index: initIndex, dashboard: initDashboard, courses: initCourses,
        details: initDetails, schedule: initSchedule, profile: initProfile, admin: initAdmin
    };
    if (pages[page]) pages[page](s);
});

/* ---------------- index.html (FR-1, FR-2) ---------------- */
function initIndex() {
    const tabs = document.querySelectorAll(".tab");
    tabs.forEach(function (t) {
        t.addEventListener("click", function () {
            tabs.forEach(x => x.classList.remove("active"));
            t.classList.add("active");
            document.querySelectorAll(".auth-form").forEach(f => f.style.display = "none");
            document.getElementById(t.dataset.form).style.display = "flex";
            showMsg("", true);
        });
    });

    document.getElementById("prereq-list").innerHTML = load("courses").map(c =>
        '<label class="check"><input type="checkbox" value="' + c.code + '"> ' + c.code + '</label>').join("");

    document.getElementById("student-login").addEventListener("submit", function (e) {
        e.preventDefault();
        const id = document.getElementById("l-id").value.trim();
        const pass = document.getElementById("l-pass").value;
        const st = load("students").find(x => x.id === id && x.password === pass);
        if (!st) { showMsg("Wrong Student ID or password.", false); return; }
        save("session", { role: "student", id: st.id });
        location.href = "dashboard.html";
    });

    document.getElementById("admin-login").addEventListener("submit", function (e) {
        e.preventDefault();
        const admin = load("admin");
        const user = document.getElementById("a-user").value.trim();
        const pass = document.getElementById("a-pass").value;
        if (user !== admin.username || pass !== admin.password) {
            showMsg("Wrong admin username or password.", false);
            return;
        }
        save("session", { role: "admin", id: "admin" });
        location.href = "admin.html";
    });

    document.getElementById("signup").addEventListener("submit", function (e) {
        e.preventDefault();
        const students = load("students");
        const id = document.getElementById("s-id").value.trim();
        const name = document.getElementById("s-name").value.trim();
        const email = document.getElementById("s-email").value.trim();
        const major = document.getElementById("s-major").value;
        const pass = document.getElementById("s-pass").value;
        const completed = Array.from(document.querySelectorAll("#prereq-list input:checked")).map(x => x.value);

        if (students.some(x => x.id === id)) { showMsg("This Student ID is already registered.", false); return; }
        if (!/^\S+@\S+\.\S+$/.test(email)) { showMsg("Please enter a valid university email.", false); return; }
        if (pass.length < 4) { showMsg("Password must be at least 4 characters.", false); return; }

        students.push({ id: id, name: name, email: email, phone: "", major: major, password: pass, completed: completed });
        save("students", students);
        this.reset();
        document.querySelector('.tab[data-form="student-login"]').click();
        document.getElementById("l-id").value = id;
        showMsg("Account created! You can login now.", true);
    });
}

/* ---------------- dashboard.html ---------------- */
function initDashboard(s) {
    const st = getStudent(s.id);
    const mine = studentCourses(s.id);
    const credits = mine.reduce((sum, c) => sum + c.credits, 0);
    const available = load("courses").filter(c => seatsLeft(c) > 0 && !mine.some(m => m.code === c.code)).length;

    document.getElementById("welcome").textContent = "Welcome, " + st.name + " (" + st.id + ")";
    document.getElementById("c-count").textContent = mine.length;
    document.getElementById("c-credits").textContent = credits;
    document.getElementById("c-avail").textContent = available;

    const rows = load("history").filter(h => h.studentId === s.id).reverse().map(function (h) {
        const c = getCourse(h.code);
        return "<tr><td>" + h.date + "</td><td>" + h.code + (c ? " - " + esc(c.title) : "") + "</td><td>" +
            badge(h.status) + "</td><td>" + esc(h.reason) + "</td></tr>";
    });
    document.getElementById("history").innerHTML = rows.length ? rows.join("") :
        '<tr><td colspan="4">No registration attempts yet. Go to Courses to register.</td></tr>';
}

/* ---------------- courses.html (FR-4, FR-5) ---------------- */
function initCourses() {
    const courses = load("courses");
    fillSelect("dept", Array.from(new Set(courses.map(c => c.dept))), "All Departments");
    fillSelect("credits", Array.from(new Set(courses.map(c => c.credits))).sort(), "All Credit Hours");
    ["search", "dept", "credits", "day"].forEach(id =>
        document.getElementById(id).addEventListener("input", drawCourses));

    document.getElementById("course-list").addEventListener("click", function (e) {
        const b = e.target.closest(".reg-btn");
        if (!b) return;
        const r = registerCourse(getSession().id, b.dataset.code);
        showMsg(r.ok ? "Registered in " + b.dataset.code + " successfully." : "Registration rejected: " + r.reason, r.ok);
        drawCourses();
    });
    drawCourses();
}

function drawCourses() {
    const s = getSession();
    const q = document.getElementById("search").value.toLowerCase();
    const dept = document.getElementById("dept").value;
    const cr = document.getElementById("credits").value;
    const day = document.getElementById("day").value;
    const mine = studentCourses(s.id).map(c => c.code);

    const list = load("courses").filter(c =>
        (c.code + " " + c.title).toLowerCase().includes(q) &&
        (dept === "" || c.dept === dept) &&
        (cr === "" || c.credits == cr) &&
        (day === "" || c.days.includes(day)));

    let html = "";
    list.forEach(function (c) {
        const action = mine.includes(c.code)
            ? '<span class="badge confirmed">Registered</span>'
            : '<button class="btn small reg-btn" data-code="' + c.code + '">Register</button>';
        html += "<tr><td>" + c.code + "</td><td>" + esc(c.title) + "</td><td>" + c.dept + "</td><td>" + c.credits +
            "</td><td>" + slot(c) + "</td><td>" + seatsLeft(c) + "/" + c.capacity + "</td><td>" +
            '<a class="btn small" href="course_details.html?code=' + c.code + '">Details</a> ' + action + "</td></tr>";
    });
    document.getElementById("course-list").innerHTML = html ||
        '<tr><td colspan="7">No courses match your search.</td></tr>';
}

/* ---------------- course_details.html (FR-6) ---------------- */
function initDetails(s) {
    const code = new URLSearchParams(location.search).get("code");
    if (!getCourse(code)) {
        document.getElementById("details").innerHTML = "<p>Course not found.</p>";
        return;
    }
    drawDetails(code, s);
}

function drawDetails(code, s) {
    const c = getCourse(code);
    const registered = studentCourses(s.id).some(x => x.code === code);
    document.getElementById("details").innerHTML =
        "<h3>" + c.code + " - " + esc(c.title) + "</h3>" +
        "<p>" + esc(c.description) + "</p>" +
        "<p><b>Department:</b> " + c.dept + "</p>" +
        "<p><b>Instructor:</b> " + esc(c.instructor) + "</p>" +
        "<p><b>Credit Hours:</b> " + c.credits + "</p>" +
        "<p><b>Prerequisite:</b> " + c.prereq + "</p>" +
        "<p><b>Day / Time:</b> " + slot(c) + "</p>" +
        "<p><b>Remaining Seats:</b> " + seatsLeft(c) + " / " + c.capacity + "</p>" +
        '<button class="btn" id="action-btn">' + (registered ? "Drop Course" : "Register") + "</button>";

    document.getElementById("action-btn").addEventListener("click", function () {
        if (registered) {
            dropCourse(s.id, code, "student");
            showMsg("You dropped " + code + ".", true);
        } else {
            const r = registerCourse(s.id, code);
            showMsg(r.ok ? "Registered in " + code + " successfully." : "Registration rejected: " + r.reason, r.ok);
        }
        drawDetails(code, s);
    });
}

/* ---------------- schedule.html (FR-9, FR-10) ---------------- */
function initSchedule() {
    document.getElementById("my-courses").addEventListener("click", function (e) {
        const b = e.target.closest(".drop-btn");
        if (!b) return;
        dropCourse(getSession().id, b.dataset.code, "student");
        showMsg("You dropped " + b.dataset.code + ".", true);
        drawSchedule();
    });
    drawSchedule();
}

function drawSchedule() {
    const mine = studentCourses(getSession().id);
    const credits = mine.reduce((sum, c) => sum + c.credits, 0);

    document.getElementById("my-courses").innerHTML = mine.map(c =>
        "<tr><td>" + c.code + "</td><td>" + esc(c.title) + "</td><td>" + c.credits + "</td><td>" + slot(c) + "</td><td>" +
        esc(c.instructor) + '</td><td><button class="btn small danger drop-btn" data-code="' + c.code + '">Drop</button></td></tr>').join("") ||
        '<tr><td colspan="6">You have no registered courses.</td></tr>';
    document.getElementById("total-credits").textContent = "Total registered credit hours: " + credits;

    // weekly timetable, one row for every hour from 8 to 17
    let html = "";
    for (let h = 8; h < 17; h++) {
        const from = String(h).padStart(2, "0") + ":00";
        const to = String(h + 1).padStart(2, "0") + ":00";
        html += "<tr><td>" + from + "</td>";
        DAYS.forEach(function (d) {
            const here = mine.filter(c => c.days.includes(d) && c.start < to && c.end > from);
            html += here.length ? '<td class="slot">' + here.map(c => c.code).join("<br>") + "</td>" : "<td></td>";
        });
        html += "</tr>";
    }
    document.getElementById("timetable").innerHTML = html;
}

/* ---------------- profile.html (FR-3) ---------------- */
function initProfile(s) {
    const st = getStudent(s.id);
    document.getElementById("p-id").value = st.id;
    document.getElementById("p-name").value = st.name;
    document.getElementById("p-major").value = st.major;
    document.getElementById("p-email").value = st.email;
    document.getElementById("p-phone").value = st.phone;

    document.getElementById("profile-form").addEventListener("submit", function (e) {
        e.preventDefault();
        const email = document.getElementById("p-email").value.trim();
        const phone = document.getElementById("p-phone").value.trim();
        const oldPass = document.getElementById("p-old").value;
        const newPass = document.getElementById("p-new").value;

        if (!/^\S+@\S+\.\S+$/.test(email)) { showMsg("Please enter a valid email.", false); return; }
        if (newPass !== "") {
            if (oldPass !== st.password) { showMsg("Current password is wrong.", false); return; }
            if (newPass.length < 4) { showMsg("New password must be at least 4 characters.", false); return; }
        }

        const students = load("students");
        const me = students.find(x => x.id === s.id);
        me.email = email;
        me.phone = phone;
        if (newPass !== "") me.password = newPass;
        save("students", students);
        st.password = me.password;
        document.getElementById("p-old").value = "";
        document.getElementById("p-new").value = "";
        showMsg("Profile updated successfully.", true);
    });
}

/* ---------------- admin.html (FR-12 to FR-16) ---------------- */
let editingCode = null;
let managingId = null;

function initAdmin() {
    drawAdmin();
    document.getElementById("course-form").addEventListener("submit", saveCourse);
    document.getElementById("cancel-edit").addEventListener("click", resetCourseForm);
    document.querySelector("main").addEventListener("click", adminClick);
}

function val(id) { return document.getElementById(id).value.trim(); }

function resetCourseForm() {
    editingCode = null;
    document.getElementById("course-form").reset();
    document.getElementById("c-code").readOnly = false;
    document.getElementById("save-btn").textContent = "Add Course";
}

// FR-12 add and FR-13 update
function saveCourse(e) {
    e.preventDefault();
    const days = Array.from(document.querySelectorAll(".day-check:checked")).map(x => x.value);
    const c = {
        code: val("c-code").toUpperCase(), title: val("c-title"), dept: val("c-dept").toUpperCase(),
        credits: Number(val("c-credits")), prereq: val("c-prereq"), days: days,
        start: val("c-start"), end: val("c-end"), instructor: val("c-instructor"),
        capacity: Number(val("c-capacity")), description: val("c-desc")
    };
    const courses = load("courses");

    if (!/^[A-Z0-9]+$/.test(c.code)) { showMsg("Course code can only have letters and numbers.", false); return; }
    if (days.length === 0) { showMsg("Choose at least one day.", false); return; }
    if (c.start >= c.end) { showMsg("End time must be after start time.", false); return; }
    if (c.prereq === c.code) { showMsg("A course cannot be its own prerequisite.", false); return; }

    if (editingCode) {
        if (c.capacity < enrolledCount(editingCode)) {
            showMsg("Capacity cannot be less than the " + enrolledCount(editingCode) + " enrolled students.", false);
            return;
        }
        courses[courses.findIndex(x => x.code === editingCode)] = c;
        showMsg("Course " + c.code + " updated.", true);
    } else {
        if (courses.some(x => x.code === c.code)) { showMsg("This course code already exists.", false); return; }
        courses.push(c);
        showMsg("Course " + c.code + " added.", true);
    }
    save("courses", courses);
    resetCourseForm();
    drawAdmin();
}

function adminClick(e) {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    const code = b.dataset.code;

    if (act === "edit") {
        const c = getCourse(code);
        editingCode = code;
        document.getElementById("c-code").value = c.code;
        document.getElementById("c-code").readOnly = true;
        document.getElementById("c-title").value = c.title;
        document.getElementById("c-dept").value = c.dept;
        document.getElementById("c-credits").value = c.credits;
        document.getElementById("c-prereq").value = c.prereq;
        document.getElementById("c-start").value = c.start;
        document.getElementById("c-end").value = c.end;
        document.getElementById("c-instructor").value = c.instructor;
        document.getElementById("c-capacity").value = c.capacity;
        document.getElementById("c-desc").value = c.description;
        document.querySelectorAll(".day-check").forEach(x => x.checked = c.days.includes(x.value));
        document.getElementById("save-btn").textContent = "Update Course";
        document.getElementById("course-form").scrollIntoView();
    } else if (act === "delete") {
        // FR-14: block delete if students are enrolled
        const n = enrolledCount(code);
        if (n > 0) {
            alert("Cannot delete " + code + ": " + n + " student(s) are enrolled. Drop them first.");
            showMsg("Delete blocked: " + n + " student(s) enrolled in " + code + ".", false);
            return;
        }
        if (!confirm("Delete course " + code + "?")) return;
        save("courses", load("courses").filter(x => x.code !== code));
        showMsg("Course " + code + " deleted.", true);
        drawAdmin();
    } else if (act === "manage") {
        managingId = b.dataset.id;
        showMsg("", true, "msg-manage");
        drawAdmin();
        document.getElementById("manage-box").scrollIntoView();
    } else if (act === "drop") {
        dropCourse(managingId, code, "admin");
        showMsg("Dropped " + code + " for student " + managingId + ".", true, "msg-manage");
        drawAdmin();
    } else if (act === "enroll") {
        const pick = document.getElementById("enroll-select").value;
        const r = registerCourse(managingId, pick);
        showMsg(r.ok ? "Enrolled student in " + pick + "." : "Enroll rejected: " + r.reason, r.ok, "msg-manage");
        drawAdmin();
    }
}

function drawAdmin() {
    const courses = load("courses");
    const students = load("students");

    // prerequisite dropdown in the form
    const prereq = document.getElementById("c-prereq");
    const keep = prereq.value;
    prereq.innerHTML = '<option value="None">None</option>' + courses.map(c => '<option value="' + c.code + '">' + c.code + "</option>").join("");
    prereq.value = keep || "None";

    // courses table
    document.getElementById("admin-courses").innerHTML = courses.map(c =>
        "<tr><td>" + c.code + "</td><td>" + esc(c.title) + "</td><td>" + c.dept + "</td><td>" + c.credits + "</td><td>" + c.prereq +
        "</td><td>" + slot(c) + "</td><td>" + esc(c.instructor) + "</td><td>" + seatsLeft(c) + "/" + c.capacity + "</td><td>" +
        '<button class="btn small" data-act="edit" data-code="' + c.code + '">Edit</button> ' +
        '<button class="btn small danger" data-act="delete" data-code="' + c.code + '">Delete</button></td></tr>').join("");

    // students table
    document.getElementById("admin-students").innerHTML = students.map(function (st) {
        const mine = studentCourses(st.id).map(c => c.code);
        return "<tr><td>" + st.id + "</td><td>" + esc(st.name) + "</td><td>" + esc(st.major) + "</td><td>" + esc(st.email) +
            "</td><td>" + esc(st.phone || "-") + "</td><td>" + (mine.join(", ") || "-") + "</td><td>" +
            '<button class="btn small" data-act="manage" data-id="' + st.id + '">Manage</button></td></tr>';
    }).join("");

    // manage one student (FR-15)
    const box = document.getElementById("manage-box");
    const target = managingId ? getStudent(managingId) : null;
    if (target) {
        box.style.display = "block";
        document.getElementById("manage-title").textContent = target.name + " (" + target.id + ") - completed: " + (target.completed.join(", ") || "none");
        const rows = studentCourses(target.id).map(c =>
            "<tr><td>" + c.code + "</td><td>" + esc(c.title) + "</td><td>" + slot(c) + '</td><td><button class="btn small danger" data-act="drop" data-code="' + c.code + '">Drop</button></td></tr>').join("");
        document.getElementById("manage-body").innerHTML =
            '<div class="table-box"><table><thead><tr><th>Code</th><th>Title</th><th>Time</th><th>Action</th></tr></thead><tbody>' +
            (rows || '<tr><td colspan="4">No enrolled courses.</td></tr>') + "</tbody></table></div>" +
            '<div class="filters"><select id="enroll-select">' +
            courses.map(c => '<option value="' + c.code + '">' + c.code + " - " + esc(c.title) + "</option>").join("") +
            '</select><button class="btn small" data-act="enroll">Enroll Student</button></div>';
    } else {
        box.style.display = "none";
    }

    // report (FR-16)
    document.getElementById("report").innerHTML = courses.map(function (c) {
        const n = enrolledCount(c.code);
        const pct = Math.round(n / c.capacity * 100);
        return "<tr><td>" + c.code + "</td><td>" + esc(c.title) + "</td><td>" + n + "</td><td>" + c.capacity +
            '</td><td><div class="bar"><div style="width:' + Math.min(pct, 100) + '%"></div></div>' + pct + "%</td></tr>";
    }).join("");
}
