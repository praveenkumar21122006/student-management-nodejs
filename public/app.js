const API = '/api';
const els = {
  dbStatus: document.getElementById('dbStatus'),
  alert: document.getElementById('alert'),
  summary: document.getElementById('summary'),
  searchInput: document.getElementById('searchInput'),
  addBtn: document.getElementById('addBtn'),
  refreshBtn: document.getElementById('refreshBtn'),
  studentsBody: document.getElementById('studentsBody'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  modalTitle: document.getElementById('modalTitle'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  cancelBtn: document.getElementById('cancelBtn'),
  form: document.getElementById('studentForm'),
  formError: document.getElementById('formError'),
  studentId: document.getElementById('studentId'),
  nameInput: document.getElementById('nameInput'),
  emailInput: document.getElementById('emailInput'),
  ageInput: document.getElementById('ageInput'),
  courseInput: document.getElementById('courseInput'),
  submitBtn: document.getElementById('submitBtn'),
};

let searchTimer;
let alertTimer;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function showAlert(message, type = 'success') {
  clearTimeout(alertTimer);
  els.alert.textContent = message;
  els.alert.className = `alert alert-${type}`;
  alertTimer = setTimeout(() => els.alert.classList.add('hidden'), 4000);
}

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  let body = {};
  try { body = await response.json(); } catch (_) { /* non-JSON response */ }
  if (!response.ok) {
    const details = body.details && typeof body.details === 'object'
      ? `: ${Object.entries(body.details).map(([k, v]) => `${k} — ${v}`).join('; ')}`
      : '';
    throw new Error(`${body.message || `Request failed (${response.status})`}${details}`);
  }
  return body;
}

async function checkHealth() {
  els.dbStatus.className = 'status-pill status-loading';
  els.dbStatus.innerHTML = '<span class="status-dot"></span><span>Checking database…</span>';
  try {
    const data = await request('/health');
    els.dbStatus.className = 'status-pill status-ok';
    els.dbStatus.innerHTML = `<span class="status-dot"></span><span>MySQL connected · ${escapeHtml(data.mysqlVersion.split('-')[0])}</span>`;
  } catch (error) {
    els.dbStatus.className = 'status-pill status-error';
    els.dbStatus.innerHTML = '<span class="status-dot"></span><span>Database unavailable</span>';
    showAlert(`Database check failed: ${error.message}`, 'error');
  }
}

async function loadStudents() {
  const search = els.searchInput.value.trim();
  const query = new URLSearchParams({ limit: '100', offset: '0' });
  if (search) query.set('search', search);

  els.studentsBody.innerHTML = '<tr><td colspan="7" class="empty-cell">Loading…</td></tr>';
  try {
    const result = await request(`/students?${query.toString()}`);
    els.summary.textContent = search
      ? `${result.count} of ${result.total} student${result.total === 1 ? '' : 's'} matching "${search}"`
      : `${result.total} student${result.total === 1 ? '' : 's'} registered`;

    if (result.data.length === 0) {
      els.studentsBody.innerHTML = `<tr><td colspan="7" class="empty-cell">${search ? 'No students match your search.' : 'No students yet. Click "+ Add Student" to register one.'}</td></tr>`;
      return;
    }

    els.studentsBody.innerHTML = result.data.map((s) => `
      <tr>
        <td><span class="badge">#${s.id}</span></td>
        <td><strong>${escapeHtml(s.name)}</strong></td>
        <td class="email">${escapeHtml(s.email)}</td>
        <td>${s.age ?? '—'}</td>
        <td>${s.course ? escapeHtml(s.course) : '<span class="badge badge-empty">—</span>'}</td>
        <td>${formatDate(s.created_at)}</td>
        <td class="actions-col">
          <div class="row-actions">
            <button class="btn btn-edit" type="button" data-action="edit" data-id="${s.id}">Edit</button>
            <button class="btn btn-danger" type="button" data-action="delete" data-id="${s.id}">Delete</button>
          </div>
        </td>
      </tr>`).join('');
  } catch (error) {
    els.studentsBody.innerHTML = '<tr><td colspan="7" class="empty-cell">Failed to load students.</td></tr>';
    showAlert(error.message, 'error');
  }
}

function openModal(student = null) {
  els.formError.classList.add('hidden');
  els.studentId.value = student ? student.id : '';
  els.modalTitle.textContent = student ? `Edit Student #${student.id}` : 'Add Student';
  els.submitBtn.textContent = student ? 'Save Changes' : 'Save Student';
  els.nameInput.value = student ? student.name : '';
  els.emailInput.value = student ? student.email : '';
  els.ageInput.value = student && student.age !== null ? student.age : '';
  els.courseInput.value = student && student.course !== null ? student.course : '';
  els.modalBackdrop.classList.remove('hidden');
  els.nameInput.focus();
}

function closeModal() {
  els.modalBackdrop.classList.add('hidden');
}

async function handleSubmit(event) {
  event.preventDefault();
  els.formError.classList.add('hidden');

  const id = els.studentId.value;
  const payload = {
    name: els.nameInput.value.trim(),
    email: els.emailInput.value.trim(),
    age: els.ageInput.value === '' ? null : Number(els.ageInput.value),
    course: els.courseInput.value.trim() || null,
  };

  els.submitBtn.disabled = true;
  try {
    if (id) {
      await request(`/students/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showAlert(`Student #${id} updated successfully`);
    } else {
      await request('/students', { method: 'POST', body: JSON.stringify(payload) });
      showAlert('Student registered successfully');
    }
    closeModal();
    await loadStudents();
  } catch (error) {
    els.formError.textContent = error.message;
    els.formError.classList.remove('hidden');
  } finally {
    els.submitBtn.disabled = false;
  }
}

async function handleRowAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;

  if (action === 'edit') {
    try {
      const result = await request(`/students/${id}`);
      openModal(result.data);
    } catch (error) {
      showAlert(error.message, 'error');
    }
    return;
  }

  if (action === 'delete') {
    if (!window.confirm(`Delete student #${id}? This cannot be undone.`)) return;
    try {
      await request(`/students/${id}`, { method: 'DELETE' });
      showAlert(`Student #${id} deleted successfully`);
      await loadStudents();
    } catch (error) {
      showAlert(error.message, 'error');
    }
  }
}

els.addBtn.addEventListener('click', () => openModal());
els.refreshBtn.addEventListener('click', () => { checkHealth(); loadStudents(); });
els.closeModalBtn.addEventListener('click', closeModal);
els.cancelBtn.addEventListener('click', closeModal);
els.modalBackdrop.addEventListener('click', (event) => {
  if (event.target === els.modalBackdrop) closeModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !els.modalBackdrop.classList.contains('hidden')) closeModal();
});
els.form.addEventListener('submit', handleSubmit);
els.studentsBody.addEventListener('click', handleRowAction);
els.searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadStudents, 250);
});

checkHealth();
loadStudents();
