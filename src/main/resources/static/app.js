const state = {
  user: null,
  equipment: [],
  currentPage: 'overview',
  scheduleDate: null,
  scheduleEquipmentId: '',
  dayBookings: [],
  analyticsDays: 30,
  analyticsData: null,
  bookingPage: 1,
  bookingResult: { items: [], total: 0, page: 1, size: 10 },
  activeRequests: 0,
  batchFailed: false,
  toastTimer: null,
  suggestionController: null,
  suggestionQuery: null,
  suggestionResults: [],
  suggestionPeriod: 'all',
  requestVersions: { equipment: 0, dashboard: 0, bookings: 0, schedule: 0, analytics: 0 }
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
  if (!state.scheduleDate) state.scheduleDate = today;
  $('#todayLabel').textContent = currentDateText();
  $('#scheduleDate').min = today;
  $('#scheduleDate').value = state.scheduleDate;
  $('#quickDate').min = today;
  $('#modalDate').min = today;
  $('#quickDate').value = state.scheduleDate;
  $('#modalDate').value = today;
  syncSchedulePresetButtons();
}

function populateEquipmentFilter(select) {
  const previousValue = select.value;
  select.innerHTML = ['<option value="">全部设备</option>', ...state.equipment.map((item) =>
    `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}（${escapeHtml(item.code)}）</option>`
  )].join('');
  if ([...select.options].some((option) => option.value === previousValue)) {
    select.value = previousValue;
  }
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
    populateEquipmentFilter($('#scheduleEquipment'));
    populateEquipmentFilter($('#bookingEquipmentFilter'));
    state.scheduleEquipmentId = $('#scheduleEquipment').value;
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
  showLoading($('#pendingList'), '正在读取待处理申请');
  try {
    const summary = await api(`/api/dashboard?date=${encodeURIComponent(today)}`);
    if (version !== state.requestVersions.dashboard) return;
    $('#metricEquipment').textContent = summary.equipmentCount;
    $('#metricBookings').textContent = summary.todayBookingCount;
    $('#metricPending').textContent = summary.pendingCount;
    $('#metricConflicts').textContent = summary.conflictCount;
    renderPending(summary.pendingBookings || []);
  } catch (error) {
    if (version !== state.requestVersions.dashboard) return;
    showInlineError($('#dashboardError'), error.message, 'dashboard');
    $('#pendingList').innerHTML = '';
  }
}

async function loadAnalytics() {
  const version = ++state.requestVersions.analytics;
  const errorNode = $('#analyticsError');
  state.analyticsData = null;
  $('#exportAnalyticsCsv').disabled = true;
  $('#exportAnalyticsReport').disabled = true;
  errorNode.classList.add('hidden');
  showLoading($('#analyticsTrendChart'), '正在读取预约趋势');
  showLoading($('#analyticsEquipmentChart'), '正在读取设备排行');
  try {
    const result = await api(`/api/dashboard/analytics?days=${state.analyticsDays}`);
    if (version !== state.requestVersions.analytics || state.user?.role !== '管理员') return;
    state.analyticsData = result;
    renderAnalytics(result);
  } catch (error) {
    if (version !== state.requestVersions.analytics || state.user?.role !== '管理员') return;
    state.analyticsData = null;
    $('#analyticsUpdatedAt').textContent = '统计暂不可用';
    $('#exportAnalyticsCsv').disabled = true;
    $('#exportAnalyticsReport').disabled = true;
    showInlineError(errorNode, error.message, 'analytics');
    $('#analyticsTrendChart').innerHTML = '';
    $('#analyticsEquipmentChart').innerHTML = '';
    $('#analyticsTableWrap').innerHTML = '';
    $('#analyticsReportPreview').innerHTML = '';
    for (const id of ['analyticsTotalApplications', 'analyticsApprovalRate', 'analyticsActiveBookings', 'analyticsConflicts']) {
      $(`#${id}`).textContent = '—';
    }
  }
}

function analyticsPercent(value, total) {
  return total ? `${((value / total) * 100).toFixed(1)}%` : '—';
}

function analyticsHours(minutes) {
  return (Number(minutes || 0) / 60).toFixed(1);
}

function dateShortLabel(value) {
  return value ? value.slice(5).replace('-', '/') : '';
}

function renderTrendChart(data) {
  const daily = data.dailyBookings;
  const width = 760;
  const height = 258;
  const plot = { left: 42, right: 746, top: 18, bottom: 211 };
  const maxValue = Math.max(4, ...daily.map((item) => Math.max(item.scheduledBookings, item.conflicts)));
  const step = daily.length > 1 ? (plot.right - plot.left) / (daily.length - 1) : 0;
  const yPosition = (value) => plot.bottom - ((value / maxValue) * (plot.bottom - plot.top));
  const line = daily.map((item, index) => `${index ? 'L' : 'M'}${plot.left + index * step},${yPosition(item.scheduledBookings)}`).join(' ');
  const barWidth = Math.min(12, (plot.right - plot.left) / Math.max(daily.length * 2.6, 1));
  const guides = Array.from({ length: 5 }, (_, index) => {
    const y = plot.top + ((plot.bottom - plot.top) * index / 4);
    const value = Math.round(maxValue * (4 - index) / 4);
    return `<g class="analytics-grid-line"><line x1="${plot.left}" y1="${y}" x2="${plot.right}" y2="${y}"/><text x="${plot.left - 9}" y="${y + 4}" text-anchor="end">${value}</text></g>`;
  }).join('');
  const bars = daily.map((item, index) => {
    const x = plot.left + index * step;
    const barHeight = Math.max(item.conflicts ? 2 : 0, (item.conflicts / maxValue) * (plot.bottom - plot.top));
    const date = escapeHtml(item.bookingDate);
    return `<rect class="analytics-conflict-bar" x="${x - barWidth / 2}" y="${plot.bottom - barHeight}" width="${barWidth}" height="${barHeight}" rx="2"><title>${date} · 冲突 ${item.conflicts} 条</title></rect>`;
  }).join('');
  const points = daily.map((item, index) => {
    const x = plot.left + index * step;
    const y = yPosition(item.scheduledBookings);
    return `<circle class="analytics-trend-dot" cx="${x}" cy="${y}" r="3"><title>${escapeHtml(item.bookingDate)} · 排程中预约 ${item.scheduledBookings} 条</title></circle>`;
  }).join('');
  const labels = daily.map((item, index) => {
    if (index !== daily.length - 1 && index % Math.max(1, Math.ceil(daily.length / 7)) !== 0) return '';
    const x = plot.left + index * step;
    return `<text class="analytics-date-label" x="${x}" y="231" text-anchor="${index === 0 ? 'start' : index === daily.length - 1 ? 'end' : 'middle'}">${escapeHtml(dateShortLabel(item.bookingDate))}</text>`;
  }).join('');
  $('#analyticsTrendChart').innerHTML = `<svg class="analytics-svg analytics-trend-svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="trendSvgTitle trendSvgDesc" preserveAspectRatio="none">
    <title id="trendSvgTitle">预约量与冲突趋势</title>
    <desc id="trendSvgDesc">${data.periodDays} 天内每日排程中预约数和冲突申请数</desc>
    ${guides}${bars}<path class="analytics-trend-line" d="${line}"/>${points}${labels}
  </svg>
  <div class="analytics-chart-legend"><span><i class="analytics-legend-line"></i>排程中预约</span><span><i class="analytics-legend-bar"></i>冲突申请</span></div>`;
}

function renderEquipmentChart(equipmentRanking) {
  if (!equipmentRanking.length) {
    $('#analyticsEquipmentChart').innerHTML = '<div class="empty-state"><strong>统计周期内暂无预约</strong><span>有新的预约记录后会在这里汇总设备使用量。</span></div>';
    return;
  }
  const width = 560;
  const height = 258;
  const plot = { left: 34, right: 548, top: 18, bottom: 194 };
  const maxBookings = Math.max(1, ...equipmentRanking.map((item) => item.bookingCount));
  const maxHours = Math.max(1, ...equipmentRanking.map((item) => Number(analyticsHours(item.bookedMinutes))));
  const groupWidth = (plot.right - plot.left) / equipmentRanking.length;
  const barWidth = Math.min(27, groupWidth * 0.28);
  const guides = Array.from({ length: 5 }, (_, index) => {
    const y = plot.top + ((plot.bottom - plot.top) * index / 4);
    return `<line class="analytics-equipment-grid" x1="${plot.left}" y1="${y}" x2="${plot.right}" y2="${y}"/>`;
  }).join('');
  const bars = equipmentRanking.map((item, index) => {
    const center = plot.left + (index + 0.5) * groupWidth;
    const bookingsHeight = (item.bookingCount / maxBookings) * (plot.bottom - plot.top);
    const hours = Number(analyticsHours(item.bookedMinutes));
    const hoursHeight = (hours / maxHours) * (plot.bottom - plot.top);
    const nameCharacters = Array.from(item.equipmentName);
    const shortName = nameCharacters.slice(0, 5).join('');
    const chartName = escapeHtml(nameCharacters.length > 5 ? `${shortName}…` : shortName);
    const equipmentName = escapeHtml(item.equipmentName);
    const equipmentCode = escapeHtml(item.equipmentCode);
    return `<rect class="analytics-equipment-bar" x="${center - barWidth - 2}" y="${plot.bottom - bookingsHeight}" width="${barWidth}" height="${bookingsHeight}" rx="2"><title>${equipmentName} · ${equipmentCode} · ${item.bookingCount} 次预约</title></rect>
      <rect class="analytics-hours-bar" x="${center + 2}" y="${plot.bottom - hoursHeight}" width="${barWidth}" height="${hoursHeight}" rx="2"><title>${equipmentName} · ${equipmentCode} · ${hours.toFixed(1)} 小时</title></rect>
      <text class="analytics-equipment-label" x="${center}" y="219" text-anchor="middle"><title>${equipmentName}</title>${chartName}</text>
      <text class="analytics-equipment-code" x="${center}" y="237" text-anchor="middle">${equipmentCode}</text>`;
  }).join('');
  $('#analyticsEquipmentChart').innerHTML = `<svg class="analytics-svg analytics-equipment-svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="equipmentSvgTitle equipmentSvgDesc" preserveAspectRatio="none">
    <title id="equipmentSvgTitle">设备预约排行</title>
    <desc id="equipmentSvgDesc">${equipmentRanking.length} 台设备的预约次数与累计预约时长对比</desc>
    ${guides}${bars}
  </svg>
  <div class="analytics-chart-legend"><span><i class="analytics-legend-bookings"></i>预约次数</span><span><i class="analytics-legend-hours"></i>预约时长</span></div>`;
}

function renderAnalyticsTable(equipmentRanking) {
  if (!equipmentRanking.length) {
    $('#analyticsTableWrap').innerHTML = '<div class="empty-state"><strong>当前周期无设备预约</strong><span>可以切换统计周期查看历史记录。</span></div>';
    return;
  }
  $('#analyticsTableWrap').innerHTML = `<table class="data-table analytics-data-table">
    <thead><tr><th scope="col">设备</th><th scope="col">设备编号</th><th scope="col">所在位置</th><th scope="col">预约次数</th><th scope="col">预约时长</th></tr></thead>
    <tbody>${equipmentRanking.map((item, index) => `<tr>
      <td><strong>${escapeHtml(item.equipmentName)}</strong><small>排名 ${index + 1}</small></td>
      <td>${escapeHtml(item.equipmentCode)}</td>
      <td>${escapeHtml(item.location)}</td>
      <td>${escapeHtml(item.bookingCount)}</td>
      <td>${analyticsHours(item.bookedMinutes)} 小时</td>
    </tr>`).join('')}</tbody>
  </table>`;
}

function analyticsReportText(data) {
  const processed = data.approvedBookings + data.rejectedBookings + data.conflictBookings;
  const approvalRate = analyticsPercent(data.approvedBookings, processed);
  const reportDate = new Date().toLocaleString('zh-CN', { hour12: false });
  const equipmentLines = data.equipmentRanking.map((item, index) =>
    `${index + 1}. ${item.equipmentName}（${item.equipmentCode}），${item.bookingCount} 次，${analyticsHours(item.bookedMinutes)} 小时`
  );
  return [
    '# LabFlow 预约治理分析月报',
    '',
    `统计区间：${data.startDate} 至 ${data.endDate}（${data.periodDays} 天）`,
    `生成时间：${reportDate}`,
    '',
    '## 预约指标',
    '',
    `- 预约申请总量：${data.totalApplications} 条`,
    `- 审批通过率：${approvalRate}（已通过 ${data.approvedBookings} 条，已处理 ${processed} 条）`,
    `- 排程中预约：${data.approvedBookings + data.pendingBookings} 条`,
    `- 待审核：${data.pendingBookings} 条`,
    `- 已驳回：${data.rejectedBookings} 条`,
    `- 冲突记录：${data.conflictBookings} 条`,
    '',
    '## 设备预约排行',
    '',
    ...(equipmentLines.length ? equipmentLines : ['统计区间内暂无设备预约记录。']),
    '',
    '> 说明：数据来源为预约和设备记录。系统没有签到或实际使用事件数据，因此本报表不计算履约率。',
    ''
  ].join('\n');
}

function renderAnalytics(data) {
  const processed = data.approvedBookings + data.rejectedBookings + data.conflictBookings;
  const active = data.approvedBookings + data.pendingBookings;
  const approvalRate = analyticsPercent(data.approvedBookings, processed);
  const periodText = `${data.startDate} 至 ${data.endDate}`;
  $('#analyticsTotalApplications').textContent = data.totalApplications.toLocaleString('zh-CN');
  $('#analyticsTotalNote').textContent = `统计区间 ${data.periodDays} 天 · ${periodText}`;
  $('#analyticsApprovalRate').textContent = approvalRate;
  $('#analyticsApprovalNote').textContent = `已通过 ${data.approvedBookings} / 已处理 ${processed} 条`;
  $('#analyticsActiveBookings').textContent = active.toLocaleString('zh-CN');
  $('#analyticsActiveNote').textContent = `待审核 ${data.pendingBookings} · 已通过 ${data.approvedBookings}`;
  $('#analyticsConflicts').textContent = data.conflictBookings.toLocaleString('zh-CN');
  $('#analyticsConflictNote').textContent = `占申请总量 ${analyticsPercent(data.conflictBookings, data.totalApplications)}`;
  $('#analyticsTrendCaption').textContent = `${periodText} · 有效预约为待审核与已通过记录`;
  $('#analyticsTableCaption').textContent = `${periodText} · 仅汇总待审核与已通过记录`;
  $('#analyticsUpdatedAt').textContent = `统计生成时间 ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`;
  $('#exportAnalyticsCsv').disabled = false;
  $('#exportAnalyticsReport').disabled = false;
  renderTrendChart(data);
  renderEquipmentChart(data.equipmentRanking);
  renderAnalyticsTable(data.equipmentRanking);
  $('#analyticsReportPreview').innerHTML = `<dl class="analytics-report-grid">
    <div><dt>预约申请</dt><dd>${escapeHtml(data.totalApplications)} 条</dd></div>
    <div><dt>已通过</dt><dd>${escapeHtml(data.approvedBookings)} 条</dd></div>
    <div><dt>待审核</dt><dd>${escapeHtml(data.pendingBookings)} 条</dd></div>
    <div><dt>已驳回</dt><dd>${escapeHtml(data.rejectedBookings)} 条</dd></div>
    <div><dt>冲突记录</dt><dd>${escapeHtml(data.conflictBookings)} 条</dd></div>
    <div><dt>审批通过率</dt><dd>${escapeHtml(approvalRate)}</dd></div>
  </dl>
  <p class="analytics-report-note">已处理数量包含通过、驳回和冲突记录。系统暂无签到数据，因此月报不估算履约完成率。</p>`;
}

function setAnalyticsPeriod(days) {
  if (![7, 14, 30].includes(days) || days === state.analyticsDays) return;
  state.analyticsDays = days;
  document.querySelectorAll('[data-analytics-days]').forEach((button) => {
    const active = Number(button.dataset.analyticsDays) === days;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  loadAnalytics();
}

function downloadTextFile(filename, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  const text = String(value ?? '');
  const safeValue = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeValue.replaceAll('"', '""')}"`;
}

function exportAnalyticsCsv() {
  const data = state.analyticsData;
  if (!data || state.user?.role !== '管理员') return;
  const rows = [
    ['预约治理统计', `${data.startDate} 至 ${data.endDate}`],
    ['指标', '数量'],
    ['预约申请总量', data.totalApplications],
    ['待审核', data.pendingBookings],
    ['已通过', data.approvedBookings],
    ['已驳回', data.rejectedBookings],
    ['冲突记录', data.conflictBookings],
    ['排程日期', '排程中预约', '冲突申请'],
    ...data.dailyBookings.map((item) => [item.bookingDate, item.scheduledBookings, item.conflicts]),
    [],
    ['设备名称', '设备编号', '位置', '预约次数', '预约时长（小时）'],
    ...data.equipmentRanking.map((item) => [item.equipmentName, item.equipmentCode, item.location, item.bookingCount, analyticsHours(item.bookedMinutes)])
  ];
  const contents = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  downloadTextFile(`LabFlow_预约治理_${data.startDate}_${data.endDate}.csv`, contents, 'text/csv;charset=utf-8');
}

function syncSchedulePresetButtons() {
  document.querySelectorAll('[data-schedule-day]').forEach((button) => {
    const date = button.dataset.scheduleDay === 'today'
      ? today
      : (() => {
        const tomorrow = new Date(`${today}T00:00:00`);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return [tomorrow.getFullYear(), String(tomorrow.getMonth() + 1).padStart(2, '0'),
          String(tomorrow.getDate()).padStart(2, '0')].join('-');
      })();
    const active = state.scheduleDate === date;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function setScheduleDate(date) {
  if (!date || date < today) {
    $('#scheduleDate').value = state.scheduleDate || today;
    return;
  }
  state.scheduleDate = date;
  $('#scheduleDate').value = date;
  $('#quickDate').value = date;
  syncSchedulePresetButtons();
  clearSuggestions('排程日期已更新。填写预约目的后，重新查找可用时段。');
  loadDaySchedule();
}

function setScheduleEquipment(equipmentId) {
  state.scheduleEquipmentId = equipmentId || '';
  $('#scheduleEquipment').value = state.scheduleEquipmentId;
  if (equipmentId) $('#quickEquipment').value = equipmentId;
  clearSuggestions('设备筛选已更新。填写预约目的后，重新查找可用时段。');
  loadDaySchedule();
}

function timeAsMinutes(value) {
  const [hours, minutes] = formatTime(value).split(':').map(Number);
  return (hours * 60) + minutes;
}

async function loadDaySchedule() {
  const version = ++state.requestVersions.schedule;
  const node = $('#timeline');
  const date = state.scheduleDate || today;
  const params = new URLSearchParams({ date, page: '1', size: '50' });
  if (state.scheduleEquipmentId) params.set('equipmentId', state.scheduleEquipmentId);
  showLoading(node, '正在读取设备时段');
  try {
    let result = await api(`/api/bookings?${params}`);
    const items = [...result.items];
    const totalPages = Math.ceil(result.total / result.size);
    for (let page = 2; page <= totalPages; page += 1) {
      params.set('page', String(page));
      result = await api(`/api/bookings?${params}`);
      items.push(...result.items);
    }
    if (version !== state.requestVersions.schedule) return;
    state.dayBookings = items.filter((booking) => ['待审核', '已通过'].includes(booking.status));
    renderDaySchedule();
  } catch (error) {
    if (version !== state.requestVersions.schedule) return;
    $('#scheduleCountHint').textContent = '设备排程暂时无法读取';
    showError(node, error.message, 'schedule');
  }
}

function renderDaySchedule() {
  const selectedEquipment = state.scheduleEquipmentId
    ? state.equipment.filter((item) => String(item.id) === state.scheduleEquipmentId)
    : state.equipment;
  const node = $('#timeline');
  const activeBookings = state.dayBookings.filter((booking) =>
    selectedEquipment.some((item) => String(item.id) === String(booking.equipmentId))
  );
  $('#scheduleCountHint').textContent = `${activeBookings.length} 条有效预约 · 排程依据为数据库实时记录`;
  if (!selectedEquipment.length) {
    node.innerHTML = '<div class="empty-state"><strong>暂无可查看设备</strong><span>更换设备筛选条件后再查看时段。</span></div>';
    return;
  }
  const ticks = Array.from({ length: 7 }, (_, index) => {
    const hour = 8 + index * 2;
    const position = (index / 6) * 100;
    return `<span class="schedule-axis-label" style="left:${position}%">${String(hour).padStart(2, '0')}:00</span>`;
  }).join('');
  const tickLines = Array.from({ length: 7 }, (_, index) =>
    `<span class="schedule-axis-line" style="left:${(index / 6) * 100}%"></span>`
  ).join('');
  const lanes = selectedEquipment.map((equipment) => {
    const bookings = state.dayBookings.filter((booking) => String(booking.equipmentId) === String(equipment.id));
    const blocks = bookings.map((booking) => {
      const start = timeAsMinutes(booking.startTime) - 480;
      const duration = Number(booking.durationMinutes) || timeAsMinutes(booking.endTime) - timeAsMinutes(booking.startTime);
      const left = Math.max(0, Math.min(100, (start / 720) * 100));
      const width = Math.max(2, Math.min(100 - left, (duration / 720) * 100));
      const label = `${formatTime(booking.startTime)}–${formatTime(booking.endTime)}`;
      return `<span class="schedule-block ${statusClass(booking.status)}"
        role="img"
        style="--schedule-left:${left}%;--schedule-width:${width}%"
        aria-label="${escapeHtml(`${equipment.name}，${label}，${booking.applicant}，${booking.purpose}，${booking.status}`)}"
        title="${escapeHtml(`${booking.applicant} · ${booking.purpose} · ${booking.status}`)}">
        <strong>${escapeHtml(label)}</strong><span>${escapeHtml(booking.purpose)}</span>
      </span>`;
    }).join('');
    return `<div class="schedule-lane">
      <div class="schedule-resource"><strong>${escapeHtml(equipment.name)}</strong><span>${escapeHtml(equipment.code)} · ${escapeHtml(equipment.location)}</span></div>
      <div class="schedule-track" aria-label="${escapeHtml(equipment.name)} 08:00 至 20:00">
        ${tickLines}${blocks}${bookings.length ? '' : '<span class="schedule-lane-empty">当天无预约</span>'}
      </div>
    </div>`;
  }).join('');
  node.innerHTML = `<div class="schedule-scroll">
    <div class="schedule-board">
      <div class="schedule-axis"><span>设备</span><div class="schedule-axis-track">${ticks}</div></div>
      ${lanes}
    </div>
  </div>
  <div class="schedule-legend"><span><i class="schedule-swatch approved"></i>已通过</span><span><i class="schedule-swatch pending"></i>待审核</span><span>08:00–20:00</span></div>
  <p class="schedule-touch-hint">左右滑动查看完整时段</p>`;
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
    equipmentId: $('#bookingEquipmentFilter').value,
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
  if (filters.equipmentId) params.set('equipmentId', filters.equipmentId);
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
  state.suggestionResults = [];
  state.suggestionPeriod = 'all';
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
    state.suggestionResults = result;
    state.suggestionPeriod = 'all';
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
  const periods = [
    { id: 'all', label: '全天' },
    { id: 'morning', label: '上午' },
    { id: 'afternoon', label: '下午' },
    { id: 'evening', label: '晚间' }
  ];
  const periodItems = (period) => available.filter((item) => {
    const start = timeAsMinutes(item.startTime);
    if (period === 'morning') return start < 12 * 60;
    if (period === 'afternoon') return start >= 12 * 60 && start < 17 * 60;
    if (period === 'evening') return start >= 17 * 60;
    return true;
  });
  const visibleItems = periodItems(state.suggestionPeriod);
  const selectedPeriod = periods.find((period) => period.id === state.suggestionPeriod);
  box.innerHTML = `
    <div class="suggestion-header"><strong>推荐时段</strong><span>${available.length} 个可用 · 按实时排程评分</span></div>
    <div class="slot-period-filter" role="group" aria-label="按时段筛选推荐">
      ${periods.map((period) => `<button class="slot-period ${state.suggestionPeriod === period.id ? 'active' : ''}"
        type="button" data-slot-period="${period.id}" aria-pressed="${state.suggestionPeriod === period.id}">
        ${period.label}<span>${periodItems(period.id).length}</span>
      </button>`).join('')}
    </div>
    <p class="slot-filter-caption">${state.suggestionPeriod === 'all' ? '可预约时段' : `${selectedPeriod.label}候选`}</p>
    ${visibleItems.length ? `<div class="suggestion-list">${visibleItems.map((item, index) => `
      <article class="suggestion-item ${index === 0 ? 'recommended' : ''}">
        <time class="suggestion-time">${escapeHtml(formatTime(item.startTime))}–${escapeHtml(formatTime(item.endTime))}<small> · ${escapeHtml(item.score)} 分</small></time>
        <span class="suggestion-reason">${escapeHtml((item.reasons || []).join('；'))}</span>
        <button class="button button-secondary suggestion-action" type="button" data-slot="${escapeHtml(formatTime(item.startTime))}">申请此时段</button>
      </article>`).join('')}</div>`
      : '<div class="slot-period-empty">该时段暂无推荐候选，可切换时间范围或修改时长。</div>'}`;
}

function switchPage(page) {
  const validPages = ['overview', 'bookings', 'equipment', 'analytics'];
  if (!validPages.includes(page)) return;
  if (page === 'analytics' && state.user?.role !== '管理员') {
    showToast('治理分析仅向实验室管理员开放。', true);
    return;
  }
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
    equipment: ['设备清单', '设备清单'],
    analytics: ['治理分析', '预约治理分析']
  };
  $('#pageLabel').textContent = headings[page][0];
  $('#pageTitle').textContent = headings[page][1];
  if (page === 'bookings') loadBookings();
  if (page === 'equipment') loadEquipment();
  if (page === 'analytics') loadAnalytics();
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
  $('#userName').textContent = user.displayName;
  $('#userRole').textContent = user.role;
  document.querySelectorAll('[data-admin-only]').forEach((item) => {
    item.classList.toggle('hidden', user.role !== '管理员');
  });
  updateDateLabels();
  Promise.all([loadEquipment(), loadDashboard()]).then(loadDaySchedule);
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
  state.scheduleDate = payload.bookingDate;
  state.scheduleEquipmentId = String(payload.equipmentId);
  $('#scheduleDate').value = state.scheduleDate;
  $('#scheduleEquipment').value = state.scheduleEquipmentId;
  $('#quickDate').value = state.scheduleDate;
  $('#quickEquipment').value = state.scheduleEquipmentId;
  syncSchedulePresetButtons();
  clearSuggestions('预约申请已提交。修改信息后，可以重新查找其他时段。');
  showToast('预约申请已提交，等待管理员确认。');
  const refreshes = [loadDashboard(), loadDaySchedule()];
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
  state.analyticsData = null;
  state.requestVersions.analytics += 1;
  state.suggestionQuery = null;
  $('#bookingDialog').close();
  $('#workspaceView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
  state.dayBookings = [];
  state.scheduleDate = null;
  state.scheduleEquipmentId = '';
  state.suggestionResults = [];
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
  $('#bookingEquipmentFilter').value = '';
  $('#bookingStatusFilter').value = '待审核';
  state.bookingPage = 1;
  switchPage('bookings');
});

$('#refreshButton').addEventListener('click', () => {
  if (state.currentPage === 'overview') {
    Promise.all([loadEquipment(), loadDashboard()]).then(loadDaySchedule);
  } else if (state.currentPage === 'bookings') {
    loadBookings();
  } else if (state.currentPage === 'analytics') {
    loadAnalytics();
  } else {
    loadEquipment();
  }
});

document.querySelectorAll('[data-schedule-day]').forEach((button) => {
  button.addEventListener('click', () => {
    if (button.dataset.scheduleDay === 'today') {
      setScheduleDate(today);
      return;
    }
    const tomorrow = new Date(`${today}T00:00:00`);
    tomorrow.setDate(tomorrow.getDate() + 1);
    setScheduleDate([tomorrow.getFullYear(), String(tomorrow.getMonth() + 1).padStart(2, '0'),
      String(tomorrow.getDate()).padStart(2, '0')].join('-'));
  });
});

document.querySelectorAll('[data-analytics-days]').forEach((button) => {
  button.addEventListener('click', () => setAnalyticsPeriod(Number(button.dataset.analyticsDays)));
});

$('#exportAnalyticsCsv').addEventListener('click', exportAnalyticsCsv);
$('#exportAnalyticsReport').addEventListener('click', () => {
  const data = state.analyticsData;
  if (!data || state.user?.role !== '管理员') return;
  downloadTextFile(`LabFlow_预约治理分析_${data.startDate}_${data.endDate}.md`,
    analyticsReportText(data), 'text/markdown;charset=utf-8');
});

$('#scheduleDate').addEventListener('change', (event) => setScheduleDate(event.currentTarget.value));
$('#scheduleEquipment').addEventListener('change', (event) => setScheduleEquipment(event.currentTarget.value));

$('#bookingEquipmentFilter').addEventListener('change', () => {
  state.bookingPage = 1;
  loadBookings();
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

$('#quickBookingForm').addEventListener('change', (event) => {
  $('#quickFormError').textContent = '';
  const equipmentId = $('#quickEquipment').value;
  const bookingDate = $('#quickDate').value;
  if (equipmentId && event.target.id === 'quickEquipment') {
    state.scheduleEquipmentId = equipmentId;
    $('#scheduleEquipment').value = equipmentId;
  }
  if (bookingDate && bookingDate >= today && event.target.id === 'quickDate') {
    state.scheduleDate = bookingDate;
    $('#scheduleDate').value = bookingDate;
    syncSchedulePresetButtons();
  }
  clearSuggestions();
  if (['quickEquipment', 'quickDate'].includes(event.target.id)) loadDaySchedule();
});

$('#suggestionBox').addEventListener('click', async (event) => {
  const periodButton = event.target.closest('[data-slot-period]');
  if (periodButton) {
    state.suggestionPeriod = periodButton.dataset.slotPeriod;
    renderSuggestions(state.suggestionResults, state.suggestionQuery?.values);
    return;
  }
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
    analytics: loadAnalytics,
    suggestions: () => {
      if (state.suggestionQuery) loadSuggestions(state.suggestionQuery.values);
    }
  };
  actions[button.dataset.retry]?.();
});
