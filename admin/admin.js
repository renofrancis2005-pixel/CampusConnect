(() => {
  "use strict";
  const STORAGE = { students: "cc_admin_students_v1", faculty: "cc_admin_faculty_v1", courses: "cc_admin_courses_v1" };
  const departments = ["Computer Science", "Information Technology", "Electronics", "Mechanical", "Civil", "Electrical", "Commerce", "Business Administration"];
  const state = { page: "dashboard", editing: null, kind: null };
  const $ = (id) => document.getElementById(id);
  const read = (kind) => { try { return JSON.parse(localStorage.getItem(STORAGE[kind]) || "[]"); } catch { return []; } };
  const save = (kind, rows) => localStorage.setItem(STORAGE[kind], JSON.stringify(rows));
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const makeId = (prefix) => prefix + "-" + Date.now().toString().slice(-7);
  const schemas = {
    students: [
      {name:"name",label:"Full name",required:true,placeholder:"e.g. Arjun Kumar"},
      {name:"studentId",label:"Student ID",required:true,placeholder:"e.g. STU1024"},
      {name:"email",label:"Email address",type:"email",required:true,placeholder:"name@college.edu"},
      {name:"department",label:"Department",type:"select",required:true,options:departments},
      {name:"year",label:"Year of study",type:"select",required:true,options:["1st Year","2nd Year","3rd Year","4th Year"]},
      {name:"phone",label:"Phone number",type:"tel",placeholder:"10-digit phone number"}
    ],
    faculty: [
      {name:"name",label:"Full name",required:true,placeholder:"e.g. Dr. Priya Sharma"},
      {name:"facultyId",label:"Faculty ID",required:true,placeholder:"e.g. FAC1001"},
      {name:"email",label:"Email address",type:"email",required:true,placeholder:"name@college.edu"},
      {name:"department",label:"Department",type:"select",required:true,options:departments},
      {name:"designation",label:"Designation",type:"select",required:true,options:["Assistant Professor","Associate Professor","Professor","Lecturer","Head of Department"]},
      {name:"phone",label:"Phone number",type:"tel",placeholder:"10-digit phone number"}
    ],
    courses: [
      {name:"name",label:"Course name",required:true,placeholder:"e.g. Data Structures"},
      {name:"code",label:"Course code",required:true,placeholder:"e.g. CS201"},
      {name:"department",label:"Department",type:"select",required:true,options:departments},
      {name:"credits",label:"Credits",type:"number",required:true,placeholder:"e.g. 4"}
    ]
  };
  const labels = {students:"Student",faculty:"Faculty",courses:"Course"};
  const titles = {dashboard:"Admin Dashboard",students:"Manage Students",faculty:"Manage Faculty",courses:"Course Management"};

  function showToast(message) {
    const toast=$("toast"); toast.textContent=message; toast.classList.add("show");
    clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>toast.classList.remove("show"),2500);
  }
  function setPage(page) {
    state.page=page;
    document.querySelectorAll(".page-section").forEach(el=>el.classList.add("hidden"));
    $(page+"Page").classList.remove("hidden");
    document.querySelectorAll(".nav-link").forEach(btn=>btn.classList.toggle("active",btn.dataset.page===page));
    $("pageTitle").textContent=titles[page];
    renderAll();
  }
  function renderDashboard() {
    const students=read("students"), faculty=read("faculty"), courses=read("courses");
    $("studentCount").textContent=students.length; $("facultyCount").textContent=faculty.length; $("courseCount").textContent=courses.length;
    const latest=[...students].slice(-5).reverse();
    $("recentStudents").innerHTML=latest.length?latest.map(s=>`<tr><td><strong>${esc(s.name)}</strong></td><td>${esc(s.studentId)}</td><td>${esc(s.department)}</td><td>${esc(s.email)}</td></tr>`).join(""):'<tr><td colspan="4" class="empty-cell">No student records yet. Add your first student.</td></tr>';
  }
  function fillDepartmentFilter(id, kind) {
    const select=$(id), current=select.value;
    const used=[...new Set(read(kind).map(x=>x.department).filter(Boolean))].sort();
    select.innerHTML='<option value="">All departments</option>'+used.map(d=>`<option value="${esc(d)}">${esc(d)}</option>`).join("");
    select.value=used.includes(current)?current:"";
  }
  function filtered(kind, searchId, deptId) {
    const query=$(searchId).value.trim().toLowerCase(), dept=$(deptId).value;
    return read(kind).filter(row=>{
      const text=Object.values(row).join(" ").toLowerCase();
      return (!query||text.includes(query))&&(!dept||row.department===dept);
    });
  }
  function actions(kind,id) {
    return `<div class="action-group"><button class="action-btn edit-btn" data-action="edit" data-kind="${kind}" data-id="${esc(id)}">Edit</button><button class="action-btn delete-btn" data-action="delete" data-kind="${kind}" data-id="${esc(id)}">Delete</button></div>`;
  }
  function renderTable(kind) {
    const config={
      students:{search:"studentSearch",dept:"studentDepartment",body:"studentsTable",count:"studentResultCount",id:"studentId",cols:r=>`<td><strong>${esc(r.name)}</strong></td><td>${esc(r.studentId)}</td><td><span class="pill">${esc(r.department)}</span></td><td>${esc(r.email)}</td><td>${esc(r.year)}</td><td>${actions(kind,r._id)}</td>`},
      faculty:{search:"facultySearch",dept:"facultyDepartment",body:"facultyTable",count:"facultyResultCount",id:"facultyId",cols:r=>`<td><strong>${esc(r.name)}</strong></td><td>${esc(r.facultyId)}</td><td><span class="pill">${esc(r.department)}</span></td><td>${esc(r.email)}</td><td>${esc(r.designation)}</td><td>${actions(kind,r._id)}</td>`},
      courses:{search:"courseSearch",dept:"courseDepartment",body:"coursesTable",count:"courseResultCount",id:"code",cols:r=>`<td><strong>${esc(r.name)}</strong></td><td>${esc(r.code)}</td><td><span class="pill">${esc(r.department)}</span></td><td>${esc(r.credits)}</td><td>${actions(kind,r._id)}</td>`}
    }[kind];
    fillDepartmentFilter(config.dept,kind);
    const rows=filtered(kind,config.search,config.dept);
    $(config.body).innerHTML=rows.length?rows.map(r=>`<tr>${config.cols(r)}</tr>`).join(""):`<tr><td colspan="6" class="empty-cell">No ${labels[kind].toLowerCase()} records found.</td></tr>`;
    $(config.count).textContent=`Showing ${rows.length} of ${read(kind).length} ${kind} records`;
  }
  function renderAll(){renderDashboard();renderTable("students");renderTable("faculty");renderTable("courses");}
  function openModal(kind,id=null) {
    state.kind=kind; state.editing=id;
    const row=id?read(kind).find(x=>x._id===id):{};
    $("modalTitle").textContent=(id?"Edit ":"Add ")+labels[kind];
    $("formError").textContent="";
    $("formFields").innerHTML=schemas[kind].map(field=>{
      const value=row?.[field.name]??"";
      let control;
      if(field.type==="select") control=`<select class="field-input" name="${field.name}" ${field.required?"required":""}><option value="">Select ${field.label.toLowerCase()}</option>${field.options.map(opt=>`<option ${value===opt?"selected":""} value="${esc(opt)}">${esc(opt)}</option>`).join("")}</select>`;
      else control=`<input class="field-input" name="${field.name}" type="${field.type||"text"}" value="${esc(value)}" placeholder="${esc(field.placeholder||"")}" ${field.required?"required":""} ${field.type==="number"?'min="1" max="10"':""}>`;
      return `<div class="field-wrap"><label>${field.label}${field.required?" *":""}</label>${control}</div>`;
    }).join("");
    $("modalBackdrop").classList.remove("hidden");
    const first=$("formFields").querySelector("input,select"); if(first) first.focus();
  }
  function closeModal(){ $("modalBackdrop").classList.add("hidden"); $("recordForm").reset(); state.editing=null; state.kind=null; }
  function validate(kind,data) {
    const required=schemas[kind].filter(f=>f.required);
    for(const f of required) if(!String(data[f.name]||"").trim()) return `${f.label} is required.`;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return "Please enter a valid email address.";
    if(data.phone && !/^\+?[0-9\s-]{7,15}$/.test(data.phone)) return "Please enter a valid phone number.";
    if(kind==="courses" && (!Number.isInteger(Number(data.credits))||Number(data.credits)<1||Number(data.credits)>10)) return "Credits must be a number between 1 and 10.";
    const uniqueField={students:"studentId",faculty:"facultyId",courses:"code"}[kind];
    const duplicate=read(kind).some(r=>r[uniqueField].toLowerCase()===data[uniqueField].toLowerCase()&&r._id!==state.editing);
    if(duplicate) return `${labels[kind]} ${uniqueField==="code"?"code":"ID"} already exists.`;
    const emailDuplicate=read(kind).some(r=>r.email.toLowerCase()===data.email.toLowerCase()&&r._id!==state.editing);
    if(emailDuplicate) return "This email address is already in use in this module.";
    return "";
  }
  function saveForm(event) {
    event.preventDefault();
    const kind=state.kind, data=Object.fromEntries(new FormData($("recordForm")).entries());
    const error=validate(kind,data); if(error){$("formError").textContent=error;return;}
    const rows=read(kind);
    if(state.editing){const index=rows.findIndex(r=>r._id===state.editing);if(index>=0) rows[index]={...rows[index],...data};}
    else rows.push({_id:makeId(kind.slice(0,3).toUpperCase()),...data,createdAt:new Date().toISOString()});
    save(kind,rows); closeModal(); renderAll(); showToast(`${labels[kind]} ${state.editing?"updated":"saved"} successfully.`);
  }
  function deleteRecord(kind,id) {
    const row=read(kind).find(r=>r._id===id); if(!row)return;
    if(!confirm(`Delete "${row.name}"? This cannot be undone.`))return;
    save(kind,read(kind).filter(r=>r._id!==id)); renderAll(); showToast(`${labels[kind]} deleted.`);
  }
  document.querySelectorAll(".nav-link").forEach(btn=>btn.addEventListener("click",()=>setPage(btn.dataset.page)));
  document.querySelectorAll("[data-open]").forEach(btn=>btn.addEventListener("click",()=>setPage(btn.dataset.open)));
  $("addStudentBtn").addEventListener("click",()=>openModal("students"));
  $("addFacultyBtn").addEventListener("click",()=>openModal("faculty"));
  $("addCourseBtn").addEventListener("click",()=>openModal("courses"));
  $("closeModal").addEventListener("click",closeModal); $("cancelModal").addEventListener("click",closeModal);
  $("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))closeModal();});
  $("recordForm").addEventListener("submit",saveForm);
  [["studentSearch","students"],["studentDepartment","students"],["facultySearch","faculty"],["facultyDepartment","faculty"],["courseSearch","courses"],["courseDepartment","courses"]].forEach(([id,kind])=>$(id).addEventListener("input",()=>renderTable(kind)));
  document.addEventListener("click",e=>{
    const btn=e.target.closest("[data-action]"); if(!btn)return;
    if(btn.dataset.action==="edit")openModal(btn.dataset.kind,btn.dataset.id);
    if(btn.dataset.action==="delete")deleteRecord(btn.dataset.kind,btn.dataset.id);
  });
  $("logoutBtn").addEventListener("click",()=>{if(confirm("Return to the CampusConnect login page?"))location.href="../login.html";});
  renderAll();
})();