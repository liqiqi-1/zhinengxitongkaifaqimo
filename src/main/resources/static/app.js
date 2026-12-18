const state = { user: null, equipment: [], demo: false, currentPage: 'overview', suggestions: [] };
const $ = (selector) => document.querySelector(selector);
const localDate = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
};
const today = localDate();
const formatDate = (value) => value ? value.replaceAll('-', '.') : '';
const formatTime = (value) => value ? value.slice(0, 5) : '';
function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character]);
}
const demoEquipment = [
  { id: 1, name: '高速冷冻离心机', code: 'CEN-04', category: '样品处理', location: 'A 栋 204', status: '可用', manager: '周老师', demandLevel: '高', nextMaintenance: '2027-01-04' },
  { id: 2, name: '激光切割机', code: 'LAS-02', category: '加工设备', location: 'B 栋 102', status: '可用', manager: '林知远', demandLevel: '中', nextMaintenance: '2026-12-26' },
  { id: 3, name: '显微成像台', code: 'MIC-07', category: '光学成像', location: 'A 栋 306', status: '可用', manager: '周老师', demandLevel: '低', nextMaintenance: '2027-01-12' },
  { id: 4, name: '示波器组', code: 'OSC-11', category: '电子测量', location: 'C 栋 118', status: '可用', manager: '陈远航', demandLevel: '低', nextMaintenance: '2027-01-27' },
  { id: 5, name: 'FDM 3D 打印机', code: '3DP-03', category: '快速成型', location: 'B 栋 105', status: '可用', manager: '林知远', demandLevel: '高', nextMaintenance: '2026-12-23' }
];
const demoBookings = [
  { id: 1, equipmentId: 1, equipmentName: '高速冷冻离心机', equipmentCode: 'CEN-04', bookingDate: today, startTime: '08:00:00', endTime: '09:30:00', durationMinutes: 90, purpose: '细胞样品分离与浓度测定', applicant: '林知远', priority: '高', status: '已通过' },
  { id: 2, equipmentId: 1, equipmentName: '高速冷冻离心机', equipmentCode: 'CEN-04', bookingDate: today, startTime: '11:00:00', endTime: '13:00:00', durationMinutes: 120, purpose: '蛋白样本梯度离心', applicant: '陈远航', priority: '中', status: '待审核' },
  { id: 3, equipmentId: 2, equipmentName: '激光切割机', equipmentCode: 'LAS-02', bookingDate: today, startTime: '13:30:00', endTime: '16:00:00', durationMinutes: 150, purpose: '课程项目外壳切割', applicant: '陈远航', priority: '中', status: '已通过' },
  { id: 4, equipmentId: 3, equipmentName: '显微成像台', equipmentCode: 'MIC-07', bookingDate: today, startTime: '15:00:00', endTime: '16:30:00', durationMinutes: 90, purpose: '材料表面缺陷成像', applicant: '林知远', priority: '低', status: '待审核' }
];

async function api(path, options = {}) {
  if (state.demo) return demoApi(path, options);
  const response = await fetch(path, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  const payload = await response.json();
  if (!response.ok || payload.success === false) throw new Error(payload.message || '请求失败');
  return payload.data;
}

function demoApi(path, options) {
  if (path.startsWith('/api/equipment')) return demoEquipment;
  if (path.startsWith('/api/dashboard')) return {
    equipmentCount: demoEquipment.length,
    todayBookingCount: demoBookings.filter((b) => b.bookingDate === today && ['待审核', '已通过'].includes(b.status)).length,
    pendingCount: demoBookings.filter((b) => b.status === '待审核').length,
    conflictCount: demoBookings.filter((b) => b.bookingDate === today && b.status === '冲突').length,
    nextBookings: demoBookings.filter((b) => b.bookingDate === today).slice(0, 5),
    pendingBookings: demoBookings.filter((b) => b.status === '待审核').slice(0, 6)
  };
  if (path.startsWith('/api/bookings')) {
    if (options.method === 'POST') {
      const body = JSON.parse(options.body);
      const equipment = demoEquipment.find((item) => item.id === Number(body.equipmentId));
      const created = { id: Date.now(), ...body, equipmentName: equipment?.name || '', equipmentCode: equipment?.code || '', applicant: state.user?.displayName || '陈远航', status: '待审核', endTime: new Date(`2000-01-01T${body.startTime}`).toTimeString().slice(0, 8) };
      const end = new Date(`2000-01-01T${body.startTime}`);
      end.setMinutes(end.getMinutes() + Number(body.durationMinutes));
      created.endTime = end.toTimeString().slice(0, 8);
      demoBookings.unshift(created);
      return created;
    }
    if (options.method === 'PUT') {
      const id = Number(path.split('/')[3]);
      const booking = demoBookings.find((item) => item.id === id);
      if (booking) Object.assign(booking, JSON.parse(options.body));
      return null;
    }
    const params = new URLSearchParams(path.split('?')[1]);
    return demoBookings.filter((booking) => (!params.get('date') || booking.bookingDate === params.get('date')) && (!params.get('status') || booking.status === params.get('status')));
  }
  if (path.startsWith('/api/suggestions')) {
    const params = new URLSearchParams(path.split('?')[1]);
    const equipmentId = Number(params.get('equipmentId'));
    const duration = Number(params.get('duration') || 90);
    const booked = demoBookings.filter((booking) => booking.equipmentId === equipmentId && booking.bookingDate === params.get('date') && ['待审核', '已通过'].includes(booking.status));
    return ['08:00', '09:30', '11:00', '13:30', '15:00', '16:30', '18:00'].map((time, index) => {
      const start = new Date(`2000-01-01T${time}`);
      const end = new Date(start.getTime() + duration * 60000);
      const endTime = end.toTimeString().slice(0, 5);
      const conflict = booked.some((booking) => time < formatTime(booking.endTime) && endTime > formatTime(booking.startTime));
      const score = conflict ? 0 : Math.min(99, 72 + (index === 2 ? 12 : 0) + (params.get('priority') === '高' && index < 3 ? 8 : 0));
      return { startTime: `${time}:00`, endTime: `${endTime}:00`, score, label: conflict ? '已有占用' : score >= 80 ? '优先推荐' : '可选', reasons: conflict ? ['与现有预约时间重叠'] : [index === 2 ? '与相邻预约留出缓冲' : '时段完整可用', '结合设备负荷与申请优先级评分'], available: !conflict };
    });
  }
  return null;
}

function showToast(message, error = false) {
  const node = $('#toast');
  node.textContent = message;
  node.className = `toast show${error ? ' error' : ''}`;
  setTimeout(() => node.className = 'toast', 2800);
}
function setLoading(on) { $('#syncStatus').innerHTML = on ? '<i></i> 正在同步' : '<i></i> 数据已同步'; }
function statusClass(status) { return status === '已通过' ? 'status-approved' : status === '待审核' ? 'status-pending' : 'status-rejected'; }
function priorityClass(priority) { return priority === '高' ? 'priority-high' : priority === '低' ? 'priority-low' : ''; }
function selectOptions(select, items) {
  select.innerHTML = items.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} · ${escapeHtml(item.code)}</option>`).join('');
}
function updateDateLabels() {
  $('#todayLabel').textContent = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
  $('#quickDate').value = today;
  $('#modalDate').value = today;
  $('#bookingDateFilter').value = today;
}

async function loadEquipment() {
  state.equipment = await api('/api/equipment');
  selectOptions($('#quickEquipment'), state.equipment);
  selectOptions($('#modalEquipment'), state.equipment);
  $('#equipmentCountLabel').textContent = state.equipment.length;
  renderEquipment();
}
async function loadDashboard() {
  setLoading(true);
  try {
    const summary = await api(`/api/dashboard?date=${today}`);
    $('#metricEquipment').textContent = summary.equipmentCount;
    $('#metricBookings').textContent = summary.todayBookingCount;
    $('#metricPending').textContent = summary.pendingCount;
    $('#metricConflicts').textContent = summary.conflictCount;
    renderTimeline(summary.nextBookings || []);
    renderPending(summary.pendingBookings || []);
  } finally { setLoading(false); }
}
function renderTimeline(bookings) {
  const node = $('#timeline');
  if (!bookings.length) { node.innerHTML = '<div class="empty-state"><span class="empty-mark">⌁</span><p>今天还没有排程记录。</p></div>'; return; }
  node.innerHTML = bookings.slice(0, 5).map((booking) => `<div class="timeline-row"><div class="timeline-time">${escapeHtml(formatTime(booking.startTime))}</div><div class="timeline-dot"></div><div class="timeline-detail"><strong>${escapeHtml(booking.equipmentName)}<span class="status-tag ${statusClass(booking.status)}">${escapeHtml(booking.status)}</span></strong><small>${escapeHtml(booking.applicant)} · ${escapeHtml(booking.purpose)} · ${escapeHtml(formatTime(booking.endTime))} 结束</small></div></div>`).join('');
}
function renderPending(bookings) {
  const node = $('#pendingList');
  if (!bookings.length) { node.innerHTML = '<div class="empty-state"><span class="empty-mark">✓</span><p>待处理申请已清空。</p></div>'; return; }
  node.innerHTML = bookings.slice(0, 4).map((booking) => `<div class="pending-item"><span class="priority-line ${priorityClass(booking.priority)}"></span><div><strong>${escapeHtml(booking.equipmentName)}</strong><small>${escapeHtml(booking.applicant)} · ${escapeHtml(booking.priority)}优先 · ${escapeHtml(booking.purpose)}</small></div></div>`).join('');
}
function renderEquipment() {
  $('#equipmentGrid').innerHTML = state.equipment.map((equipment) => `<article class="equipment-card"><div class="equipment-top"><div><h4>${escapeHtml(equipment.name)}</h4><p class="equipment-code">${escapeHtml(equipment.code)} · ${escapeHtml(equipment.category)}</p></div><span class="equipment-status">${escapeHtml(equipment.status)}</span></div><div class="equipment-meta"><div><span>所在位置</span><strong>${escapeHtml(equipment.location)}</strong></div><div><span>需求压力</span><strong>${escapeHtml(equipment.demandLevel)}</strong></div><div><span>设备管理员</span><strong>${escapeHtml(equipment.manager)}</strong></div><div><span>下次维护</span><strong>${escapeHtml(equipment.nextMaintenance)}</strong></div></div></article>`).join('');
}

async function loadBookings() {
  const params = new URLSearchParams({ page: '1', size: '50' });
  if ($('#bookingDateFilter').value) params.set('date', $('#bookingDateFilter').value);
  if ($('#bookingStatusFilter').value) params.set('status', $('#bookingStatusFilter').value);
  $('#bookingTableWrap').innerHTML = '<div class="loading-table"></div>';
  try {
    const bookings = await api(`/api/bookings?${params}`);
    renderBookingTable(bookings || []);
  } catch (error) {
    $('#bookingTableWrap').innerHTML = `<div class="empty-state"><span class="empty-mark">!</span><p>${escapeHtml(error.message)}</p></div>`;
  }
}
function renderBookingTable(bookings) {
  if (!bookings.length) { $('#bookingTableWrap').innerHTML = '<div class="empty-state"><span class="empty-mark">⌁</span><p>这个筛选条件下没有预约记录。</p></div>'; return; }
  $('#bookingTableWrap').innerHTML = `<table class="booking-table"><thead><tr><th>设备</th><th>日期与时间</th><th>申请人</th><th>实验目的</th><th>优先级</th><th>状态</th><th>操作</th></tr></thead><tbody>${bookings.map((booking) => `<tr><td><strong>${escapeHtml(booking.equipmentName)}</strong><small>${escapeHtml(booking.equipmentCode)}</small></td><td>${escapeHtml(formatDate(booking.bookingDate))}<small>${escapeHtml(formatTime(booking.startTime))} - ${escapeHtml(formatTime(booking.endTime))}</small></td><td>${escapeHtml(booking.applicant || '陈远航')}</td><td>${escapeHtml(booking.purpose)}</td><td>${escapeHtml(booking.priority)}</td><td><span class="status-tag ${statusClass(booking.status)}">${escapeHtml(booking.status)}</span></td><td>${booking.status === '待审核' && state.user?.role === '管理员' ? `<div class="table-actions"><button class="table-action approve-action" data-action="approve" data-id="${escapeHtml(booking.id)}">通过</button><button class="table-action reject-action" data-action="reject" data-id="${escapeHtml(booking.id)}">驳回</button></div>` : booking.status === '待审核' ? '<span style="color:#a2ada8">等待管理员</span>' : '<span style="color:#a2ada8">—</span>'}</td></tr>`).join('')}</tbody></table>`;
}

async function loadSuggestions(equipmentId, date, duration, priority) {
  const box = $('#suggestionBox');
  box.innerHTML = '<div class="loading-line"></div><div class="loading-line short"></div>';
  try {
    const params = new URLSearchParams({ equipmentId, date, duration, priority });
    state.suggestions = await api(`/api/suggestions?${params}`);
    const available = state.suggestions.filter((item) => item.available);
    if (!available.length) {
      box.innerHTML = '<div class="empty-state"><span class="empty-mark">⌁</span><p>所选日期没有合适空档，<br>试试其他日期或设备。</p></div>';
      return;
    }
    box.innerHTML = `<div class="suggestion-head"><strong>建议时段</strong><small>${available.length} 个可用 · 选择一个提交申请</small></div><div class="suggestion-list">${available.slice(0, 4).map((item, index) => `<button type="button" class="suggestion-item suggestion-choice ${index === 0 ? 'recommended' : ''}" data-slot="${escapeHtml(formatTime(item.startTime))}"><span class="suggestion-time">${escapeHtml(formatTime(item.startTime))}<br><span style="font-size:10px;color:#9aa7a2;font-weight:400">至 ${escapeHtml(formatTime(item.endTime))}</span></span><span><strong class="suggestion-score">${escapeHtml(item.score)} 分</strong><small style="display:block;color:#9aa7a2;margin-top:3px">${escapeHtml(item.label)}</small></span><span class="suggestion-reason">${escapeHtml(item.reasons[0])}</span></button>`).join('')}</div>`;
  } catch (error) {
    box.innerHTML = `<div class="empty-state"><span class="empty-mark">!</span><p>${escapeHtml(error.message)}</p></div>`;
  }
}

function switchPage(page) {
  state.currentPage = page;
  document.querySelectorAll('.page-panel').forEach((panel) => panel.classList.add('hidden'));
  $(`#${page}Page`).classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.page === page));
  const labels = { overview: ['概览', '今天的资源状态'], bookings: ['预约工作台', '预约申请与处理'], equipment: ['资源与规则', '设备状态与维护窗口'] };
  $('#pageLabel').textContent = labels[page][0];
  $('#pageTitle').textContent = labels[page][1];
  if (page === 'bookings') loadBookings();
}
function openModal() { $('#modal').classList.remove('hidden'); $('#modal').setAttribute('aria-hidden', 'false'); }
function closeModal() { $('#modal').classList.add('hidden'); $('#modal').setAttribute('aria-hidden', 'true'); }

async function createBooking(payload) {
  await api('/api/bookings', { method: 'POST', body: JSON.stringify(payload) });
  showToast('预约申请已提交，等待管理员确认');
  await Promise.all([loadDashboard(), loadBookings()]);
}
function enterWorkspace(user, demo) {
  state.user = user;
  state.demo = demo;
  $('#loginView').classList.add('hidden');
  $('#workspaceView').classList.remove('hidden');
  $('#userName').textContent = user.displayName;
  $('#userRole').textContent = user.role;
  $('#userAvatar').textContent = user.displayName.slice(0, 1);
  updateDateLabels();
  Promise.all([loadEquipment(), loadDashboard()]).catch(() => showToast('数据加载失败，请检查服务或数据库配置', true));
}

$('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('#loginError').textContent = '';
  try {
    const result = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: $('#loginUsername').value.trim(), password: $('#loginPassword').value }) });
    enterWorkspace(result.user, false);
  } catch (error) {
    $('#loginError').textContent = error.message.includes('Failed to fetch') ? '无法连接服务。请启动后端，或使用本地预览查看界面。' : error.message;
  }
});
$('#demoButton').addEventListener('click', () => {
  const isTeacher = $('#loginUsername').value.trim() === 'teacher';
  enterWorkspace({ displayName: isTeacher ? '周老师' : '陈远航', role: isTeacher ? '管理员' : '学生' }, true);
});
$('#logoutButton').addEventListener('click', async () => {
  if (!state.demo) {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* The local view exits if the session has expired. */ }
  }
  state.demo = false;
  state.user = null;
  $('#workspaceView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
});
$('#refreshButton').addEventListener('click', () => state.currentPage === 'bookings' ? loadBookings() : loadDashboard());
document.querySelectorAll('.nav-item').forEach((item) => item.addEventListener('click', () => switchPage(item.dataset.page)));
document.querySelectorAll('[data-go]').forEach((item) => item.addEventListener('click', () => switchPage(item.dataset.go)));

$('#quickBookingForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const purpose = $('#quickPurpose').value.trim();
  if (!purpose) { showToast('请填写实验目的', true); return; }
  await loadSuggestions(Number($('#quickEquipment').value), $('#quickDate').value, Number($('#quickDuration').value), $('#quickPriority').value);
});
$('#suggestionBox').addEventListener('click', async (event) => {
  const choice = event.target.closest('[data-slot]');
  if (!choice) return;
  const payload = {
    equipmentId: Number($('#quickEquipment').value), bookingDate: $('#quickDate').value,
    startTime: choice.dataset.slot, durationMinutes: Number($('#quickDuration').value),
    purpose: $('#quickPurpose').value.trim(), priority: $('#quickPriority').value
  };
  choice.disabled = true;
  try { await createBooking(payload); }
  catch (error) { showToast(error.message, true); choice.disabled = false; }
});

$('#newBookingButton').addEventListener('click', openModal);
$('#closeModal').addEventListener('click', closeModal);
$('.modal-backdrop').addEventListener('click', closeModal);
$('#modalBookingForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const purpose = $('#modalPurpose').value.trim();
  if (!purpose) { showToast('请填写实验目的', true); return; }
  try {
    await createBooking({ equipmentId: Number($('#modalEquipment').value), bookingDate: $('#modalDate').value,
      startTime: $('#modalStart').value, durationMinutes: Number($('#modalDuration').value),
      purpose, priority: $('#modalPriority').value });
    closeModal();
    event.currentTarget.reset();
  } catch (error) { showToast(error.message, true); }
});
$('#bookingFilterButton').addEventListener('click', loadBookings);
$('#bookingTableWrap').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const status = button.dataset.action === 'approve' ? '已通过' : '已驳回';
  button.disabled = true;
  try {
    await api(`/api/bookings/${button.dataset.id}/status`, { method: 'PUT', body: JSON.stringify({ status, note: status === '已通过' ? '管理员已确认资源与安全条件' : '时段需要调整，请重新申请' }) });
    showToast(status === '已通过' ? '预约已通过' : '预约已驳回');
    await Promise.all([loadBookings(), loadDashboard()]);
  } catch (error) { showToast(error.message, true); button.disabled = false; }
});
