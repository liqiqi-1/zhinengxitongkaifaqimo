const state = {
  user: null,
  equipment: [],
  currentPage: 'overview',
  bookingPage: 1,
  bookingResult: { items: [], total: 0, page: 1, size: 10 },
  activeRequests: 0,
  batchFailed: false,
  toastTimer: null,
  suggestionController: null,
  suggestionQuery: null,
  requestVersions: { equipment: 0, dashboard: 0, bookings: 0 }
};

const $ = (selector) => document.querySelector(selector);
const localDate = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
};
const today = localDate();

function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character]);
}

function formatDate(value) {
  return value ? String(value).replaceAll('-', '.') : '—';
}

function formatTime(value) {
  return value ? String(value).slice(0, 5) : '—';
}

function setSyncState(text, hasError = false) {
  const node = $('#syncStatus');
  node.textContent = text;
  node.dataset.state = hasError ? 'error' : 'ready';
}

function beginRequest() {
  if (state.activeRequests === 0) state.batchFailed = false;
  state.activeRequests += 1;
  setSyncState('正在读取数据');
}

function finishRequest(failed) {
  state.activeRequests = Math.max(0, state.activeRequests - 1);
  state.batchFailed ||= failed;
  if (state.activeRequests === 0) {
    setSyncState(state.batchFailed ? '数据读取失败，可重试' : '数据已更新', state.batchFailed);
  }
}

function expireSession() {
  state.user = null;
  $('#workspaceView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
  $('#loginError').textContent = '登录状态已过期，请重新登录。';
}

async function api(path, options = {}) {
  beginRequest();
  let failed = true;
  try {
    const response = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const responseText = await response.text();
    let payload = {};
    if (responseText) {
      try {
        payload = JSON.parse(responseText);
      } catch {
        throw new Error('服务器返回了无法读取的数据，请稍后重试。');
      }
    }
    if (response.status === 401 && !path.startsWith('/api/auth/login')) {
      expireSession();
    }
    if (!response.ok || payload.success === false) {
      throw new Error(payload.message || (response.status === 401 ? '账号或密码不正确' : '请求未完成，请稍后重试。'));
    }
    failed = false;
    return payload.data;
  } catch (error) {
    if (error.name === 'AbortError') {
      failed = false;
      throw error;
    }
    if (error instanceof TypeError) {
      throw new Error('无法连接服务，请检查后端是否已启动。');
    }
    throw error;
  } finally {
    finishRequest(failed);
  }
}

function showToast(message, isError = false) {
  const node = $('#toast');
  node.textContent = message;
  node.className = `toast show${isError ? ' error' : ''}`;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { node.className = 'toast'; }, 3200);
}

function showLoading(node, label = '正在读取数据') {
  node.classList.remove('has-table');
  node.innerHTML = `<div class="loading-message"><span>${escapeHtml(label)}</span><span class="loading-bar" aria-hidden="true"></span></div>`;
}

function showError(node, message, retryTarget) {
  node.innerHTML = `<div class="empty-state"><strong>${escapeHtml(message)}</strong><button class="button button-secondary" type="button" data-retry="${escapeHtml(retryTarget)}">重试</button></div>`;
}

function showInlineError(node, message, retryTarget) {
  node.innerHTML = `${escapeHtml(message)} <button class="text-button" type="button" data-retry="${escapeHtml(retryTarget)}">重试</button>`;
  node.classList.remove('hidden');
}

function statusClass(status) {
  if (status === '已通过') return 'status-approved';
  if (status === '待审核') return 'status-pending';
  if (status === '已驳回' || status === '冲突') return 'status-rejected';
  return '';
}

function priorityClass(priority) {
  if (priority === '高') return 'priority-high';
  if (priority === '低') return 'priority-low';
  return 'priority-medium';
}

function currentDateText(value = today) {
  if (!value) return '全部日期';
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
}

function updateDateLabels() {
  $('#todayLabel').textContent = currentDateText();
  $('#scheduleDateHint').textContent = currentDateText();
  $('#quickDate').min = today;
  $('#modalDate').min = today;
  $('#quickDate').value = today;
  $('#modalDate').value = today;
}

function populateEquipmentSelect(select) {
  const previousValue = select.value;
  const available = state.equipment.filter((item) => item.status === '可用');
  if (!available.length) {
    select.innerHTML = '<option value="">暂无可预约设备</option>';
    select.disabled = true;
    return;
  }
  select.disabled = false;
  select.innerHTML = available.map((item) =>
    `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}（${escapeHtml(item.code)}）</option>`
  ).join('');
  if (available.some((item) => String(item.id) === previousValue)) select.value = previousValue;
}

async function loadEquipment() {
  const version = ++state.requestVersions.equipment;
  $('#equipmentError').classList.add('hidden');
  showLoading($('#equipmentTableWrap'), '正在读取设备清单');
  try {
    const equipment = await api('/api/equipment');
    if (version !== state.requestVersions.equipment) return;
    state.equipment = equipment;
    populateEquipmentSelect($('#quickEquipment'));
    populateEquipmentSelect($('#modalEquipment'));
    renderEquipment();
  } catch (error) {
    if (version !== state.requestVersions.equipment) return;
    $('#equipmentTableWrap').innerHTML = '';
    showInlineError($('#equipmentError'), error.message, 'equipment');
  }
}

async function loadDashboard() {
  const version = ++state.requestVersions.dashboard;
  $('#dashboardError').classList.add('hidden');
  showLoading($('#timeline'), '正在读取当日预约');
  showLoading($('#pendingList'), '正在读取待处理申请');
  try {
    const summary = await api(`/api/dashboard?date=${encodeURIComponent(today)}`);
    if (version !== state.requestVersions.dashboard) return;
    $('#metricEquipment').textContent = summary.equipmentCount;
    $('#metricBookings').textContent = summary.todayBookingCount;
    $('#metricPending').textContent = summary.pendingCount;
    $('#metricConflicts').textContent = summary.conflictCount;
    renderTimeline(summary.nextBookings || []);
    renderPending(summary.pendingBookings || []);
  } catch (error) {
    if (version !== state.requestVersions.dashboard) return;
    showInlineError($('#dashboardError'), error.message, 'dashboard');
    $('#timeline').innerHTML = '';
    $('#pendingList').innerHTML = '';
  }
}

function renderTimeline(bookings) {
  const node = $('#timeline');
  if (!bookings.length) {
    node.innerHTML = '<div class="empty-state"><strong>今天暂无有效预约</strong><span>提交预约后，已通过和待审核的记录会显示在这里。</span></div>';
    return;
  }
  node.innerHTML = bookings.map((booking) => `
    <article class="timeline-row">
      <time class="timeline-time">${escapeHtml(formatTime(booking.startTime))}</time>
      <div class="timeline-detail">
        <strong>${escapeHtml(booking.equipmentName)} · ${escapeHtml(formatTime(booking.endTime))} 结束</strong>
        <small>${escapeHtml(booking.applicant)} · ${escapeHtml(booking.purpose)}</small>
      </div>
      <span class="status-tag ${statusClass(booking.status)}">${escapeHtml(booking.status)}</span>
    </article>
  `).join('');
}

function renderPending(bookings) {
  const node = $('#pendingList');
  if (!bookings.length) {
    node.innerHTML = '<div class="empty-state"><strong>暂无待处理申请</strong><span>新的申请会显示在这里。</span></div>';
    return;
  }
  node.innerHTML = bookings.map((booking) => `
    <article class="pending-item">
      <div class="pending-copy">
        <strong>${escapeHtml(booking.equipmentName)} · ${escapeHtml(booking.bookingDate)}</strong>
        <small>${escapeHtml(booking.applicant)} · ${escapeHtml(formatTime(booking.startTime))}–${escapeHtml(formatTime(booking.endTime))} · ${escapeHtml(booking.purpose)}</small>
      </div>
      <span class="${priorityClass(booking.priority)}">${escapeHtml(booking.priority)}优先</span>
    </article>
  `).join('');
}

function renderEquipment() {
  $('#equipmentCountLabel').textContent = state.equipment.length;
  const node = $('#equipmentTableWrap');
  if (!state.equipment.length) {
    node.classList.remove('has-table');
    node.innerHTML = '<div class="empty-state"><strong>暂无设备记录</strong><span>设备数据加载后会显示在这里。</span></div>';
    return;
  }
  node.classList.add('has-table');
  node.innerHTML = `
    <p class="table-hint">左右滑动可查看完整表格。</p>
    <table class="data-table">
      <thead><tr><th scope="col">设备名称</th><th scope="col">分类与编号</th><th scope="col">位置</th><th scope="col">设备状态</th><th scope="col">管理员</th><th scope="col">使用需求</th><th scope="col">下次维护</th></tr></thead>
      <tbody>${state.equipment.map((item) => `
        <tr>
          <td><strong>${escapeHtml(item.name)}</strong></td>
          <td>${escapeHtml(item.category)}<small>${escapeHtml(item.code)}</small></td>
          <td>${escapeHtml(item.location)}</td>
          <td class="${item.status === '可用' ? 'status-approved' : 'status-rejected'}">${escapeHtml(item.status)}</td>
          <td>${escapeHtml(item.manager)}</td>
          <td>${escapeHtml(item.demandLevel)}</td>
          <td>${escapeHtml(formatDate(item.nextMaintenance))}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function bookingFilters() {
  return {
    keyword: $('#bookingSearch').value.trim(),
    date: $('#bookingDateFilter').value,
    status: $('#bookingStatusFilter').value
  };
}

async function loadBookings() {
  const version = ++state.requestVersions.bookings;
  const filters = bookingFilters();
  $('#bookingError').classList.add('hidden');
  showLoading($('#bookingTableWrap'), '正在读取预约记录');
  $('#pagination').innerHTML = '';
  const params = new URLSearchParams({ page: state.bookingPage, size: 10 });
  if (filters.keyword) params.set('keyword', filters.keyword);
  if (filters.date) params.set('date', filters.date);
  if (filters.status) params.set('status', filters.status);
  try {
    const result = await api(`/api/bookings?${params}`);
    if (version !== state.requestVersions.bookings) return;
    state.bookingResult = result;
    renderBookings(result);
    renderPagination(result);
  } catch (error) {
    if (version !== state.requestVersions.bookings) return;
    $('#bookingTableWrap').innerHTML = '';
    showInlineError($('#bookingError'), error.message, 'bookings');
  }
}

function renderBookings(result) {
  const node = $('#bookingTableWrap');
  if (!result.items.length) {
    node.classList.remove('has-table');
    const hasFilter = Object.values(bookingFilters()).some(Boolean);
    node.innerHTML = `<div class="empty-state empty-table"><strong>${hasFilter ? '没有符合条件的预约记录' : '暂无预约记录'}</strong><span>${hasFilter ? '修改日期、状态或关键词后重新筛选。' : '创建预约后，记录会显示在这里。'}</span></div>`;
    return;
  }
  node.classList.add('has-table');
  const isAdmin = state.user?.role === '管理员';
  node.innerHTML = `
    <p class="table-hint">左右滑动可查看完整表格。</p>
    <table class="data-table">
      <thead><tr><th scope="col">设备</th><th scope="col">日期与时段</th><th scope="col">申请人</th><th scope="col">实验目的</th><th scope="col">优先级</th><th scope="col">状态</th><th scope="col">操作</th></tr></thead>
      <tbody>${result.items.map((booking) => {
        const canCancel = booking.status === '待审核' && (isAdmin || booking.applicantId === state.user?.id);
        const controls = [];
        if (isAdmin && booking.status === '待审核') {
          controls.push(`<button class="button button-secondary table-action" type="button" data-action="approve" data-id="${escapeHtml(booking.id)}">通过</button>`);
          controls.push(`<button class="button button-secondary table-action" type="button" data-action="reject" data-id="${escapeHtml(booking.id)}">驳回</button>`);
        }
        if (canCancel) {
          controls.push(`<button class="button button-secondary table-action" type="button" data-action="cancel" data-id="${escapeHtml(booking.id)}">撤销</button>`);
        }
        return `
          <tr>
            <td><strong>${escapeHtml(booking.equipmentName)}</strong><small>${escapeHtml(booking.equipmentCode)}</small></td>
            <td>${escapeHtml(formatDate(booking.bookingDate))}<small>${escapeHtml(formatTime(booking.startTime))}–${escapeHtml(formatTime(booking.endTime))}</small></td>
            <td>${escapeHtml(booking.applicant)}</td>
            <td>${escapeHtml(booking.purpose)}</td>
            <td class="${priorityClass(booking.priority)}">${escapeHtml(booking.priority)}</td>
            <td><span class="status-tag ${statusClass(booking.status)}">${escapeHtml(booking.status)}</span></td>
            <td>${controls.length ? `<div class="table-actions">${controls.join('')}</div>` : '<span aria-label="无可用操作">—</span>'}</td>
          </tr>`;
      }).join('')}</tbody>
    </table>`;
}

function renderPagination(result) {
  const totalPages = Math.max(1, Math.ceil(result.total / result.size));
  $('#pagination').innerHTML = `
    <span class="pagination-count">共 ${escapeHtml(result.total)} 条 · 第 ${escapeHtml(result.page)} / ${totalPages} 页</span>
    <div class="pagination-actions">
      <button class="button button-secondary" type="button" data-page="previous" ${result.page <= 1 ? 'disabled' : ''}>上一页</button>
      <button class="button button-secondary" type="button" data-page="next" ${result.page >= totalPages ? 'disabled' : ''}>下一页</button>
    </div>`;
}

function suggestionKey(query) {
  return JSON.stringify(query);
}

function clearSuggestions(message = '预约信息已修改，请重新查找可用时段。') {
  state.suggestionQuery = null;
  if (state.suggestionController) state.suggestionController.abort();
  state.suggestionController = null;
  $('#suggestionBox').innerHTML = `<p class="placeholder-message">${escapeHtml(message)}</p>`;
}

function collectQuickBooking() {
  return {
    equipmentId: Number($('#quickEquipment').value),
    bookingDate: $('#quickDate').value,
    durationMinutes: Number($('#quickDuration').value),
    priority: $('#quickPriority').value,
    purpose: $('#quickPurpose').value.trim()
  };
}

async function loadSuggestions(query) {
  if (state.suggestionController) state.suggestionController.abort();
  const controller = new AbortController();
  state.suggestionController = controller;
  state.suggestionQuery = { key: suggestionKey(query), values: query };
  const box = $('#suggestionBox');
  showLoading(box, '正在查找时段');
  const params = new URLSearchParams({
    equipmentId: query.equipmentId,
    date: query.bookingDate,
    duration: query.durationMinutes,
    priority: query.priority
  });
  try {
    const result = await api(`/api/suggestions?${params}`, { signal: controller.signal });
    if (controller.signal.aborted) return;
    state.suggestionController = null;
    renderSuggestions(result, query);
  } catch (error) {
    if (error.name === 'AbortError') return;
    if (controller.signal.aborted) return;
    state.suggestionController = null;
    showError(box, error.message, 'suggestions');
  }
}

function renderSuggestions(suggestions, query) {
  const available = suggestions.filter((item) => item.available);
  const box = $('#suggestionBox');
  if (!available.length) {
    box.innerHTML = '<div class="empty-state"><strong>所选日期暂无合适时段</strong><span>可更换设备、日期或使用时长后再次查询。</span></div>';
    return;
  }
  box.innerHTML = `
    <div class="suggestion-header"><strong>可用时段</strong><span>找到 ${available.length} 个，评分来自实际排程计算</span></div>
    <div class="suggestion-list">${available.map((item, index) => `
      <article class="suggestion-item ${index === 0 ? 'recommended' : ''}">
        <time class="suggestion-time">${escapeHtml(formatTime(item.startTime))}–${escapeHtml(formatTime(item.endTime))}<small> · ${escapeHtml(item.score)} 分</small></time>
        <span class="suggestion-reason">${escapeHtml((item.reasons || []).join('；'))}</span>
        <button class="button button-secondary suggestion-action" type="button" data-slot="${escapeHtml(formatTime(item.startTime))}">申请此时段</button>
      </article>`).join('')}</div>`;
}

function switchPage(page) {
  const validPages = ['overview', 'bookings', 'equipment'];
  if (!validPages.includes(page)) return;
  state.currentPage = page;
  document.querySelectorAll('.page-panel').forEach((panel) => panel.classList.add('hidden'));
  $(`#${page}Page`).classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach((item) => {
    const active = item.dataset.page === page;
    item.classList.toggle('active', active);
    item.setAttribute('aria-current', active ? 'page' : 'false');
  });
  const headings = {
    overview: ['今日排程', '实验室资源'],
    bookings: ['预约记录', '预约记录'],
    equipment: ['设备清单', '设备清单']
  };
  $('#pageLabel').textContent = headings[page][0];
  $('#pageTitle').textContent = headings[page][1];
  if (page === 'bookings') loadBookings();
  if (page === 'equipment') loadEquipment();
}

function openBookingDialog() {
  $('#modalFormError').textContent = '';
  $('#modalEquipment').value = $('#quickEquipment').value;
  $('#modalDate').value = $('#quickDate').value || today;
  $('#modalStart').value = nextCandidateStart($('#modalDate').value);
  $('#modalDuration').value = $('#quickDuration').value;
  $('#modalPriority').value = $('#quickPriority').value;
  $('#bookingDialog').showModal();
}

function nextCandidateStart(date) {
  const candidates = ['08:00', '09:30', '11:00', '13:30', '15:00', '16:30', '18:00'];
  if (date > today) return candidates[0];

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const nextStart = candidates.find((candidate) => {
    const [hour, minute] = candidate.split(':').map(Number);
    return hour * 60 + minute > currentMinutes;
  });
  if (nextStart) return nextStart;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextDate = [tomorrow.getFullYear(), String(tomorrow.getMonth() + 1).padStart(2, '0'),
    String(tomorrow.getDate()).padStart(2, '0')].join('-');
  $('#modalDate').value = nextDate;
  return candidates[0];
}

function enterWorkspace(user) {
  state.user = user;
  $('#loginView').classList.add('hidden');
  $('#workspaceView').classList.remove('hidden');
  $('#userName').textContent = user.displayName === '陈远航' ? '李琪琪' : user.displayName;
  $('#userRole').textContent = user.role;
  updateDateLabels();
  Promise.all([loadEquipment(), loadDashboard()]);
}

function setButtonLoading(button, label) {
  button.dataset.originalText = button.textContent;
  button.disabled = true;
  button.textContent = label;
}

function restoreButton(button) {
  button.disabled = false;
  if (button.dataset.originalText) {
    button.textContent = button.dataset.originalText;
    delete button.dataset.originalText;
  }
}

async function createBooking(payload) {
  await api('/api/bookings', { method: 'POST', body: JSON.stringify(payload) });
  clearSuggestions('预约申请已提交。修改信息后，可以重新查找其他时段。');
  showToast('预约申请已提交，等待管理员确认。');
  const refreshes = [loadDashboard()];
  if (state.currentPage === 'bookings') refreshes.push(loadBookings());
  await Promise.all(refreshes);
}

async function handleBookingAction(button) {
  const bookingId = button.dataset.id;
  const action = button.dataset.action;
  if (action === 'cancel' && !window.confirm('确认撤销这条待审核预约吗？')) return;
  setButtonLoading(button, '处理中');
  try {
    if (action === 'cancel') {
      await api(`/api/bookings/${encodeURIComponent(bookingId)}`, { method: 'DELETE' });
      showToast('预约已撤销。');
    } else {
      const status = action === 'approve' ? '已通过' : '已驳回';
      const note = status === '已通过' ? '管理员已确认资源与安全条件' : '时段需要调整，请重新申请';
      await api(`/api/bookings/${encodeURIComponent(bookingId)}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, note })
      });
      showToast(status === '已通过' ? '预约已通过。' : '预约已驳回。');
    }
    await Promise.all([loadBookings(), loadDashboard()]);
  } catch (error) {
    showToast(error.message, true);
    restoreButton(button);
  }
}

$('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = $('#loginButton');
  if (!form.reportValidity()) return;
  $('#loginError').textContent = '';
  setButtonLoading(button, '正在登录');
  try {
    const result = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: $('#loginUsername').value.trim(), password: $('#loginPassword').value })
    });
    enterWorkspace(result.user);
  } catch (error) {
    $('#loginError').textContent = error.message;
  } finally {
    restoreButton(button);
  }
});

$('#logoutButton').addEventListener('click', async () => {
  const button = $('#logoutButton');
  setButtonLoading(button, '正在退出');
  let endedOnServer = true;
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    endedOnServer = false;
  }
  state.user = null;
  state.equipment = [];
  state.suggestionQuery = null;
  $('#bookingDialog').close();
  $('#workspaceView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
  $('#loginError').textContent = endedOnServer ? '' : '本地已退出，服务器会话未确认结束。';
  restoreButton(button);
});

document.querySelectorAll('.nav-item').forEach((button) => {
  button.addEventListener('click', () => switchPage(button.dataset.page));
});

document.querySelectorAll('[data-go]').forEach((button) => {
  button.addEventListener('click', () => switchPage(button.dataset.go));
});

$('#pendingLink').addEventListener('click', () => {
  $('#bookingSearch').value = '';
  $('#bookingDateFilter').value = '';
  $('#bookingStatusFilter').value = '待审核';
  state.bookingPage = 1;
  switchPage('bookings');
});

$('#refreshButton').addEventListener('click', () => {
  if (state.currentPage === 'overview') {
    Promise.all([loadEquipment(), loadDashboard()]);
  } else if (state.currentPage === 'bookings') {
    loadBookings();
  } else {
    loadEquipment();
  }
});

$('#quickBookingForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!event.currentTarget.reportValidity()) return;
  const query = collectQuickBooking();
  if (!query.purpose) {
    $('#quickFormError').textContent = '请填写实验目的后再查找时段。';
    $('#quickPurpose').focus();
    return;
  }
  if (!query.equipmentId || query.bookingDate < today) {
    $('#quickFormError').textContent = '请选择有效设备和不早于今天的日期。';
    return;
  }
  $('#quickFormError').textContent = '';
  setButtonLoading($('#suggestButton'), '正在查找');
  await loadSuggestions(query);
  restoreButton($('#suggestButton'));
});

$('#quickBookingForm').addEventListener('input', () => {
  $('#quickFormError').textContent = '';
  clearSuggestions();
});

$('#quickBookingForm').addEventListener('change', () => {
  $('#quickFormError').textContent = '';
  clearSuggestions();
});

$('#suggestionBox').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-slot]');
  if (!button) return;
  const currentValues = collectQuickBooking();
  if (!state.suggestionQuery || state.suggestionQuery.key !== suggestionKey(currentValues)) {
    clearSuggestions();
    showToast('预约信息已变化，请重新查找时段。', true);
    return;
  }
  setButtonLoading(button, '正在提交');
  try {
    await createBooking({
      equipmentId: currentValues.equipmentId,
      bookingDate: currentValues.bookingDate,
      startTime: button.dataset.slot,
      durationMinutes: currentValues.durationMinutes,
      purpose: currentValues.purpose,
      priority: currentValues.priority
    });
  } catch (error) {
    showToast(error.message, true);
    restoreButton(button);
  }
});

$('#newBookingButton').addEventListener('click', openBookingDialog);
$('#closeDialog').addEventListener('click', () => $('#bookingDialog').close());
$('#bookingDialog').addEventListener('click', (event) => {
  if (event.target === $('#bookingDialog')) $('#bookingDialog').close();
});

$('#modalBookingForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = $('#modalSubmit');
  if (!form.reportValidity()) return;
  const payload = {
    equipmentId: Number($('#modalEquipment').value),
    bookingDate: $('#modalDate').value,
    startTime: $('#modalStart').value,
    durationMinutes: Number($('#modalDuration').value),
    purpose: $('#modalPurpose').value.trim(),
    priority: $('#modalPriority').value
  };
  if (!payload.equipmentId || payload.bookingDate < today || !payload.purpose) {
    $('#modalFormError').textContent = '请检查设备、日期和实验目的。';
    return;
  }
  $('#modalFormError').textContent = '';
  setButtonLoading(submitButton, '正在提交');
  try {
    await createBooking(payload);
    $('#bookingDialog').close();
    form.reset();
    $('#modalDate').value = today;
    $('#modalDuration').value = '90';
    $('#modalPriority').value = '中';
  } catch (error) {
    $('#modalFormError').textContent = error.message;
  } finally {
    restoreButton(submitButton);
  }
});

$('#bookingFilters').addEventListener('submit', (event) => {
  event.preventDefault();
  state.bookingPage = 1;
  loadBookings();
});

$('#pagination').addEventListener('click', (event) => {
  const button = event.target.closest('[data-page]');
  if (!button || button.disabled) return;
  state.bookingPage += button.dataset.page === 'next' ? 1 : -1;
  loadBookings();
});

$('#bookingTableWrap').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (button && !button.disabled) handleBookingAction(button);
});

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-retry]');
  if (!button) return;
  const actions = {
    equipment: loadEquipment,
    dashboard: loadDashboard,
    bookings: loadBookings,
    suggestions: () => {
      if (state.suggestionQuery) loadSuggestions(state.suggestionQuery.values);
    }
  };
  actions[button.dataset.retry]?.();
});
