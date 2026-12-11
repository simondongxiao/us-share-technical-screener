(function () {
  'use strict';

  var root = document.documentElement;
  var state = { rows: [], filter: 'core', query: '', sort: 'opportunity', desc: true, performance: null, performanceSelectionDate: null };
  var labels = {
    core: '全部核心机会',
    a: 'TYPE A｜错杀反转 · Fundamental Reversal',
    b: 'TYPE B｜趋势恢复 · Fundamental Trend Recovery',
    c: 'TYPE C｜强趋势 / 突破 · Fundamental Leader / Breakout',
    d: 'TYPE D｜催化驱动 · Fundamental + Catalyst',
    strong_waiting: '基本面强｜等待技术触发',
    pending: '技术强｜基本面待补',
    new: '今日新机会',
    changes: '机会状态变化',
    avoid: '基本面恶化 / Value Trap'
  };
  var typeDefinitions = {
    a: '基本面仍有韧性，但股价深度回撤并出现止跌或反转迹象。',
    b: '基本面较强或改善，股价从调整中重新站回趋势。',
    c: '基本面支持，股价处于强趋势、接近前高或已经突破。',
    d: '基本面与明确事件催化共振，等待催化兑现或继续强化。'
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }
  function num(value, digits) {
    var n = Number(value);
    return Number.isFinite(n) ? n.toFixed(digits == null ? 1 : digits) : 'N/A';
  }
  function cap(value) {
    var n = Number(value);
    return Number.isFinite(n) ? '$' + (n / 1e9).toFixed(1) + 'B' : 'N/A';
  }
  function isType(row, type) {
    return String(row.Opportunity_Type || '').toUpperCase() === type;
  }
  function buildOpportunityArrays(data) {
    var rows = Array.isArray(data.records) ? data.records.slice() : [];
    var byTicker = {};
    rows.forEach(function (row) { byTicker[row.ticker] = row; });
    var coreLimit = Number(data.counts && data.counts.core) || 0;
    var core = rows.filter(function (row) { return row.Core_Opportunity === true; })
      .sort(function (a, b) { return Number(b.Opportunity_Score || 0) - Number(a.Opportunity_Score || 0); })
      .slice(0, coreLimit);
    function typed(type) { return rows.filter(function (row) { return isType(row, type); }); }
    var newTickers = (data.newOpportunities || []).map(function (x) { return x.Ticker || x.ticker; });
    var changeTickers = (data.changes || []).map(function (x) { return x.Ticker || x.ticker; });
    var avoidTickers = data.avoidTickers || [];
    state.opportunityByTicker = byTicker;
    state.coreOpportunities = core;
    state.typeA = typed('TYPE A');
    state.typeB = typed('TYPE B');
    state.typeC = typed('TYPE C');
    state.typeD = typed('TYPE D');
    state.fundamentalWaitingTechnical = rows.filter(function (row) { return ['COMPLETE', 'PARTIAL', 'MINIMUM_COMPLETE'].indexOf(row.Fundamental_Data_Status) >= 0 && row.Core_Opportunity !== true; });
    state.technicalStrongFundamentalPending = rows.filter(function (row) { return isType(row, 'FUNDAMENTAL PENDING'); });
    state.newOpportunities = rows.filter(function (row) { return newTickers.indexOf(row.ticker) >= 0; });
    state.opportunityChanges = rows.filter(function (row) { return changeTickers.indexOf(row.ticker) >= 0; });
    state.valueTraps = rows.filter(function (row) { return avoidTickers.indexOf(row.ticker) >= 0; });
    state.rows = rows;
  }
  function rowMatches(row) {
    var q = state.query.trim().toLowerCase();
    if (q && !(String(row.ticker || '').toLowerCase().includes(q) || String(row.name || '').toLowerCase().includes(q) || String(row.exchange || '').toLowerCase().includes(q))) return false;
    if (state.filter === 'core') return state.coreOpportunities.indexOf(row) >= 0;
    if (state.filter === 'a') return state.typeA.indexOf(row) >= 0;
    if (state.filter === 'b') return state.typeB.indexOf(row) >= 0;
    if (state.filter === 'c') return state.typeC.indexOf(row) >= 0;
    if (state.filter === 'd') return state.typeD.indexOf(row) >= 0;
    if (state.filter === 'strong_waiting') return state.fundamentalWaitingTechnical.indexOf(row) >= 0;
    if (state.filter === 'pending') return state.technicalStrongFundamentalPending.indexOf(row) >= 0;
    if (state.filter === 'new') return state.newOpportunities.indexOf(row) >= 0;
    if (state.filter === 'changes') return state.opportunityChanges.indexOf(row) >= 0;
    if (state.filter === 'avoid') return state.valueTraps.indexOf(row) >= 0;
    return true;
  }
  function sortRows(rows) {
    var key = state.sort;
    return rows.sort(function (a, b) {
      var av = key === 'alpha' ? String(a.ticker || '') : key === 'cap' ? Number(a.Market_Cap || 0) : Number(a.Opportunity_Score || 0);
      var bv = key === 'alpha' ? String(b.ticker || '') : key === 'cap' ? Number(b.Market_Cap || 0) : Number(b.Opportunity_Score || 0);
      var result = typeof av === 'string' ? av.localeCompare(bv) : av - bv;
      return state.desc ? -result : result;
    });
  }
  function css() {
    if (document.getElementById('opportunityUiStyle')) return;
    var style = document.createElement('style');
    style.id = 'opportunityUiStyle';
    style.textContent = '#opportunityPanel{display:none;position:fixed;inset:0;z-index:20;background:#f6f5f1;color:#18211f;overflow:auto;font:14px/1.45 Arial,"Microsoft YaHei",sans-serif}.oppHead{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid #dedbd2;background:#ebe7dc}.oppBrand{font-weight:800;font-size:20px;margin-right:8px}.oppBtn,.oppSelect,.oppInput{height:34px;border:1px solid #c9c5b9;background:#fffdfa;border-radius:6px;padding:0 10px}.oppBtn{cursor:pointer}.oppBtn.active{background:#2e6f9e;color:#fff;border-color:#2e6f9e}.oppInput{min-width:220px;flex:1}.oppSummary{display:grid;grid-template-columns:repeat(8,minmax(110px,1fr));gap:8px;padding:12px 16px}.oppStat{background:#fffdfa;border:1px solid #dedbd2;border-radius:6px;padding:8px 10px}.oppStat b{display:block;font-size:18px}.oppSummary span{color:#67716e;font-size:12px}.oppBody{padding:0 16px 24px}.oppToolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.oppDefinitions{display:grid;grid-template-columns:repeat(4,minmax(180px,1fr));gap:8px;padding:0 16px 12px}.oppDefinition{padding:8px 10px;border-top:2px solid #2e6f9e;background:#fffdfa}.oppDefinition b{display:block;margin-bottom:3px}.oppDefinition span{color:#67716e;font-size:12px}.oppTableWrap{overflow:auto;background:#fffdfa;border:1px solid #dedbd2;border-radius:6px}.oppTable{width:100%;border-collapse:collapse;min-width:1450px}.oppTable th,.oppTable td{padding:8px;border-bottom:1px solid #ece9e1;text-align:left;white-space:nowrap}.oppTable th{position:sticky;top:0;background:#ebe7dc;z-index:1}.oppTable tr:hover{background:#f0eee7}.oppTicker{font:700 13px Consolas,monospace;color:#2e6f9e;cursor:pointer}.oppMuted{color:#67716e}.oppEmpty{text-align:center;padding:36px;color:#67716e}.oppDetail{display:none;position:fixed;right:20px;top:80px;width:min(520px,calc(100vw - 40px));max-height:calc(100vh - 110px);overflow:auto;background:#fffdfa;border:1px solid #c9c5b9;border-radius:8px;box-shadow:0 12px 32px #0002;padding:16px;z-index:22}.oppDetail h3{margin:0 0 10px}.oppDetailGrid{display:grid;grid-template-columns:145px 1fr;gap:7px;border-top:1px solid #ece9e1;padding-top:10px}.oppDetailGrid span{color:#67716e}.oppClose{float:right}.oppMode{margin-left:auto}@media(max-width:900px){.oppSummary{grid-template-columns:repeat(2,1fr)}.oppDefinitions{grid-template-columns:1fr 1fr}.oppBrand{width:100%}.oppMode{margin-left:0}}';
    style.textContent += '.oppPerformance{border:1px solid #dedbd2;background:#f2f0e9;padding:12px 14px;margin:0 16px 24px}.oppPerformanceHead{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:10px}.oppPerformanceHead b{display:block;font-size:16px}.oppPerformanceHead span{display:block;color:#67716e;font-size:12px;margin-top:3px}.oppEvidence{border:1px solid #c9c5b9;background:#fffdfa;padding:6px 9px;color:#18211f!important;max-width:440px}.oppPerfTableWrap{overflow:auto;background:#fffdfa;border:1px solid #dedbd2;margin-top:10px}.oppPerfTable{width:100%;border-collapse:collapse;min-width:850px}.oppPerfTable th,.oppPerfTable td{padding:7px 8px;border-bottom:1px solid #ece9e1;text-align:right;white-space:nowrap}.oppPerfTable th:first-child,.oppPerfTable td:first-child,.oppPerfTable th:last-child,.oppPerfTable td:last-child{text-align:left}.oppPerfNote{color:#67716e;font-size:12px;margin-top:8px}.oppPerfPicker{display:flex;align-items:center;gap:8px;margin-top:10px}.oppPerfPicker select{height:30px;border:1px solid #c9c5b9;background:#fffdfa;padding:0 8px}.oppPerfMembers{display:grid;grid-template-columns:1fr;gap:10px;margin-top:10px}.oppPerfGroup{background:#fffdfa;border:1px solid #dedbd2;padding:8px 10px}.oppPerfGroup>b{display:block;margin-bottom:6px}.oppPerfMemberTable{width:100%;border-collapse:collapse;min-width:900px;font:12px Consolas,monospace}.oppPerfMemberTable th,.oppPerfMemberTable td{padding:5px 7px;border-top:1px solid #ece9e1;text-align:right;white-space:nowrap}.oppPerfMemberTable th:nth-child(2),.oppPerfMemberTable td:nth-child(2){text-align:left}.oppPerfPositive{color:#c84435}.oppPerfNegative{color:#11805a}.oppPerfStatus{font-weight:700;color:#174f70}@media(max-width:900px){.oppPerformanceHead{display:block}.oppEvidence{margin-top:8px;max-width:none}}';
    document.head.appendChild(style);
  }
  function makePanel() {
    var panel = document.createElement('section');
    panel.id = 'opportunityPanel';
    panel.innerHTML = '<div class="oppHead"><div class="oppBrand">基本面 × 技术面机会</div><button id="oppBack" class="oppBtn">返回技术筛选</button><select id="oppFilter" class="oppSelect"></select><input id="oppSearch" class="oppInput" placeholder="搜索代码 / 公司 / 交易所" /><select id="oppSort" class="oppSelect"><option value="opportunity">机会分</option><option value="cap">市值</option><option value="alpha">字母</option></select><button id="oppDir" class="oppBtn" title="切换升序 / 降序">↓</button></div><div id="oppSummary" class="oppSummary"></div><div class="oppDefinitions"><div class="oppDefinition"><b>TYPE A｜错杀反转</b><span>' + typeDefinitions.a + '</span></div><div class="oppDefinition"><b>TYPE B｜趋势恢复</b><span>' + typeDefinitions.b + '</span></div><div class="oppDefinition"><b>TYPE C｜强趋势 / 突破</b><span>' + typeDefinitions.c + '</span></div><div class="oppDefinition"><b>TYPE D｜催化驱动</b><span>' + typeDefinitions.d + '</span></div></div><div class="oppBody"><div id="oppToolbar" class="oppToolbar"></div><div id="oppTableWrap" class="oppTableWrap"></div></div><section id="oppPerformance" class="oppPerformance"></section><div id="oppDetail" class="oppDetail"></div></section>';
    document.querySelector('.app').appendChild(panel);
    Object.keys(labels).forEach(function (key) {
      var option = document.createElement('option'); option.value = key; option.textContent = labels[key]; document.getElementById('oppFilter').appendChild(option);
    });
    document.getElementById('oppBack').onclick = function () { panel.style.display = 'none'; document.querySelector('.main').style.display = ''; };
    document.getElementById('oppFilter').onchange = function (event) { state.filter = event.target.value; render(); };
    document.getElementById('oppSearch').oninput = function (event) { state.query = event.target.value; render(); };
    document.getElementById('oppSort').onchange = function (event) { state.sort = event.target.value; render(); };
    document.getElementById('oppDir').onclick = function () { state.desc = !state.desc; eventlessRender(); };
    return panel;
  }
  function eventlessRender() { document.getElementById('oppDir').textContent = state.desc ? '↓' : '↑'; render(); }
  function renderSummary(data) {
    var c = data.counts;
    document.getElementById('oppSummary').innerHTML = [['数据日期', data.dataDate], ['$10B+ Universe', data.universeCount], ['基本面覆盖', data.fundamentalCoveragePct + '%'], ['Core Opportunities', c.core], ['TYPE A', c.typeA], ['TYPE B', c.typeB], ['TYPE C / D', c.typeC + ' / ' + c.typeD], ['Fundamental Pending', c.pending]].map(function (x) { return '<div class="oppStat"><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('');
    document.getElementById('oppSummary').innerHTML += '<div class="oppStat"><span>基本面资料时点</span><b>' + esc((data.fundamentalAsOfDates || []).join(' / ') || '待补') + '</b></div><div class="oppStat"><span>资料新鲜度</span><b>' + (data.fundamentalFreshness && data.fundamentalFreshness.CARRIED_FORWARD ? '沿用旧资料，非今日更新' : '见各记录原始日期') + '</b></div>';
  }
  function pct(value, suffix) {
    if (value === null || value === undefined || value === '') return '待观察';
    var n = Number(value);
    if (!Number.isFinite(n)) return '待观察';
    return (n > 0 ? '+' : '') + n.toFixed(2) + (suffix || '%');
  }
  function renderPerformance() {
    var host = document.getElementById('oppPerformance');
    if (!host) return;
    var data = state.performance;
    if (!data) {
      host.innerHTML = '<div class="oppPerformanceHead"><div><b>近5日综合排名收益跟踪</b><span>历史效果数据尚未生成。</span></div></div>';
      return;
    }
    var horizonRows = (data.horizons || []).map(function (item) {
      return '<tr><td>' + esc(item.horizon) + '个交易日</td><td>' + esc(item.matureCohorts) + ' / ' + esc(item.trackedCohorts) + '</td><td>' + pct(item.top20AverageReturnPct) + '</td><td>' + pct(item.high5AverageReturnPct) + '</td><td>' + pct(item.low5AverageReturnPct) + '</td><td>' + pct(item.highMinusLowPctPoints, '个百分点') + '</td><td>' + esc(item.conclusion) + '</td></tr>';
    }).join('');
    var selections = data.recentSelections || [];
    var defaultSelection = data.latestSelection && data.latestSelection.members.length ? data.latestSelection : (data.latestNonEmptySelection || data.latestSelection);
    var selectedDate = state.performanceSelectionDate || (defaultSelection && defaultSelection.selectionDate);
    var latest = selections.find(function (item) { return item.selectionDate === selectedDate; }) || data.latestSelection;
    var groups = '';
    if (latest) {
      groups = ['HIGH_5', 'LOW_5'].map(function (bucket) {
        var title = bucket === 'HIGH_5' ? '近5日综合排名前5名' : '近5日综合排名后5名';
        var members = latest.members.filter(function (item) { return item.bucket === bucket; }).map(function (item) {
          var cls = item.currentReturnPct == null || Number(item.currentReturnPct) === 0 ? '' : Number(item.currentReturnPct) > 0 ? 'oppPerfPositive' : 'oppPerfNegative';
          return '<tr><td>#' + esc(item.compositeRank) + '</td><td><b>' + esc(item.ticker) + '</b> · ' + esc(item.opportunityType) + '</td><td>' + esc(item.rollingPoints) + '</td><td>' + esc(item.appearances) + ' / 5</td><td>' + num(item.averageRank, 1) + '</td><td>$' + num(item.entryClose, 2) + '</td><td>$' + num(item.currentClose, 2) + '</td><td class="' + cls + '">' + pct(item.currentReturnPct) + '</td><td>' + pct(item.return5Pct) + '</td><td>' + pct(item.return10Pct) + '</td><td>' + pct(item.return20Pct) + '</td></tr>';
        }).join('');
        return '<div class="oppPerfGroup"><b>' + title + '</b><div class="oppPerfTableWrap"><table class="oppPerfMemberTable"><thead><tr><th>综合排名</th><th>标的 / Type</th><th>积分</th><th>入榜日</th><th>平均名次</th><th>入选价</th><th>当前价</th><th>当前收益</th><th>5日</th><th>10日</th><th>20日</th></tr></thead><tbody>' + members + '</tbody></table></div></div>';
      }).join('');
      groups = '<div class="oppPerfNote">当前查看选择日：' + esc(latest.selectionDate) + ' · 窗口覆盖 <span class="oppPerfStatus">' + esc(latest.windowCoverage) + '</span> · ' + (latest.status === 'VALID' ? '正式名单' : latest.status === 'EMPTY' ? '当日无 Core 入选股票' : '预备名单，缺少 ' + esc(latest.missingSnapshotDates.join('、'))) + '</div><div class="oppPerfMembers">' + groups + '</div>';
    }
    var historyRows = (data.selectionHistory || []).slice().reverse().map(function (item) {
      return '<tr><td>' + esc(item.selectionDate) + '</td><td>' + esc(item.windowCoverage) + '</td><td>' + (item.status === 'VALID' ? '正式' : item.status === 'EMPTY' ? '无入选' : '预备') + '</td><td>' + esc(item.sessionsElapsed) + '</td><td>' + pct(item.high5CurrentReturnPct) + '</td><td>' + pct(item.low5CurrentReturnPct) + '</td><td>' + pct(item.highMinusLowCurrentPctPoints, '个百分点') + '</td></tr>';
    }).join('');
    var picker = '<div class="oppPerfPicker"><span>查看具体选择日</span><select id="oppPerfSelection">' + selections.slice().reverse().map(function (item) { return '<option value="' + esc(item.selectionDate) + '"' + (latest && item.selectionDate === latest.selectionDate ? ' selected' : '') + '>' + esc(item.selectionDate) + ' · ' + esc(item.windowCoverage) + ' · ' + (item.status === 'VALID' ? '正式' : item.status === 'EMPTY' ? '无入选' : '预备') + '</option>'; }).join('') + '</select></div>';
    host.innerHTML = '<div class="oppPerformanceHead"><div><b>近5日综合排名收益跟踪</b><span>以当日 Core Top20 为范围；最近5个交易日每日第1名计20分、第20名计1分、未入榜计0分，累计积分后比较前5与后5。</span></div><span class="oppEvidence">' + esc(data.overallConclusion) + '</span></div><div class="oppPerfTableWrap"><table class="oppPerfTable"><thead><tr><th>选择日</th><th>窗口覆盖</th><th>状态</th><th>已运行交易日</th><th>前5当前收益</th><th>后5当前收益</th><th>前5－后5</th></tr></thead><tbody>' + historyRows + '</tbody></table></div>' + picker + groups + '<div class="oppPerfNote">以下为完整5日窗口批次的正式前瞻统计；不足5日的预备名单不纳入。</div><div class="oppPerfTableWrap"><table class="oppPerfTable"><thead><tr><th>观察期</th><th>成熟批次 / 正式批次</th><th>前20平均</th><th>综合前5</th><th>综合后5</th><th>前5－后5</th><th>判断</th></tr></thead><tbody>' + horizonRows + '</tbody></table></div><div class="oppPerfNote">收盘口径；少于10个成熟批次不判断明显差异。明确差异至少需要20个成熟批次、平均差≥2个百分点且批次自举95%区间不含0。</div>';
    var selection = document.getElementById('oppPerfSelection');
    if (data.latestSelection && data.latestSelection.missingSnapshotDates.length) {
      host.insertAdjacentHTML('afterbegin', '<div class="oppPerfNote">当前5个交易日窗口覆盖 ' + esc(data.latestSelection.windowCoverage) + '；缺少 ' + esc(data.latestSelection.missingSnapshotDates.join('、')) + ' 的原始选股快照。未倒填历史排名，该窗口不进入正式收益统计。</div>');
    }
    host.insertAdjacentHTML('beforeend', '<div class="oppPerfNote">不同选择日的名单可能重叠；缺少完整入场或到期价格的批次不进入正式组间收益统计。</div>');
    if (data.latestSelection && data.latestSelection.status === 'EMPTY') {
      host.insertAdjacentHTML('afterbegin', '<div class="oppPerfNote">' + esc(data.asOfDate) + '：当日无 Core Top20；下方保留历史选择日的原始名单并更新跟踪收益，历史名单不代表今日推荐。</div>');
    }
    if (selection) selection.onchange = function (event) { state.performanceSelectionDate = event.target.value; renderPerformance(); };
  }
  function render() {
    if (!state.data) return;
    renderSummary(state.data);
    renderPerformance();
    var rows = sortRows(state.rows.filter(rowMatches));
    document.getElementById('oppToolbar').innerHTML = '<span class="oppMuted">' + esc(labels[state.filter]) + ' · ' + rows.length + ' 只</span><span class="oppMuted">覆盖不足的标的保留在 Fundamental Pending，不进入 Core</span>';
    if (!rows.length) { document.getElementById('oppTableWrap').innerHTML = '<div class="oppEmpty">当前暂无符合条件股票</div>'; return; }
    document.getElementById('oppTableWrap').innerHTML = '<table class="oppTable"><thead><tr><th>Ticker</th><th>Company</th><th>Price</th><th>Market Cap</th><th>Opportunity Type</th><th>Fundamental Revision</th><th>Fundamental Score</th><th>Trend State</th><th>Location</th><th>Technical %ile</th><th>RS %ile</th><th>Opportunity Score</th><th>Why Now</th><th>Next Trigger</th><th>Main Risk</th><th>Fundamental Data</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td><span class="oppTicker" data-ticker="' + esc(r.ticker) + '">' + esc(r.ticker) + '</span></td><td>' + esc(r.name || 'N/A') + '</td><td>$' + num(r.price, 2) + '</td><td>' + cap(r.Market_Cap) + '</td><td>' + esc(r.Opportunity_Type || 'UNCLASSIFIED') + '</td><td>' + esc(r.Fundamental_Revision_State || 'N/A') + '</td><td>' + num(r.Fundamental_Score) + '</td><td>' + esc(r.trend_state || 'N/A') + '</td><td>' + esc(r.location_state || 'N/A') + '</td><td>' + num(r.Technical_Percentile) + '</td><td>' + num(r.RS_Percentile || r.relative_strength_score) + '</td><td>' + num(r.Opportunity_Score) + '</td><td>' + esc(r.Why_Now || 'N/A') + '</td><td>' + esc(r.Next_Trigger || 'N/A') + '</td><td>' + esc(r.Main_Risk || 'N/A') + '</td><td>' + esc(r.Fundamental_Data_Status || 'N/A') + '</td></tr>'; }).join('') + '</tbody></table>';
    document.querySelectorAll('.oppTicker').forEach(function (node) { node.onclick = function () { showDetail(state.opportunityByTicker[node.dataset.ticker]); }; });
  }
  function showDetail(row) {
    if (!row) return;
    var detail = document.getElementById('oppDetail');
    var fields = [['Ticker / Company', (row.ticker || '') + ' · ' + (row.name || '')], ['价格 / 市值', '$' + num(row.price, 2) + ' · ' + cap(row.Market_Cap)], ['Opportunity', row.Opportunity_Type], ['基本面状态', (row.Fundamental_Revision_State || 'N/A') + ' · ' + (row.Fundamental_Data_Status || 'N/A')], ['Revenue / EPS trend', (row.Revenue_Revision || 'N/A') + ' / ' + (row.EPS_Revision || 'N/A')], ['Orders / Backlog / KPI', [row.Orders_Trend, row.Backlog_Trend, row.Core_KPI_Trend].map(function (x) { return x || 'N/A'; }).join(' / ')], ['Margin / FCF', [row.Gross_Margin_Trend, row.Operating_Margin_Trend, row.FCF_Trend].map(function (x) { return x || 'N/A'; }).join(' / ')], ['Trend / Location / Regime', [row.trend_state, row.location_state, row.technical_regime].map(function (x) { return x || 'N/A'; }).join(' / ')], ['Technical / RS percentile', num(row.Technical_Percentile) + ' / ' + num(row.RS_Percentile || row.relative_strength_score)], ['Drawdown / daily change', num(row.drawdown_60d_high) + '% / ' + num(row.daily_return) + '%'], ['Catalyst', (row.Catalyst_Tags || 'N/A') + ' · confidence ' + num(row.Catalyst_Score)], ['Why Now', row.Why_Now], ['Next Trigger', row.Next_Trigger], ['Main Risk / Invalidation', row.Main_Risk + ' / technical deterioration ' + num(row.Technical_Deterioration_Score)]];
    fields.splice(4, 0, ['基本面资料日期 / 新鲜度', (row.Fundamental_AsOf_Date || '待补') + ' / ' + (row.Fundamental_Freshness_Status || 'N/A') + (row.Fundamental_Data_Age_Days == null ? '' : ' · 距行情日 ' + row.Fundamental_Data_Age_Days + ' 天')]);
    detail.innerHTML = '<button class="oppBtn oppClose">关闭</button><h3>' + esc(row.ticker) + ' · ' + esc(row.name) + '</h3><div class="oppDetailGrid">' + fields.map(function (f) { return '<span>' + esc(f[0]) + '</span><b>' + esc(f[1] || 'N/A') + '</b>'; }).join('') + '</div>';
    detail.style.display = 'block'; detail.querySelector('.oppClose').onclick = function () { detail.style.display = 'none'; };
  }
  function openOpportunity() {
    document.querySelector('.main').style.display = 'none'; document.getElementById('opportunityPanel').style.display = 'block'; render();
  }
  function init() {
    css();
    var top = document.querySelector('.top');
    var button = document.createElement('button'); button.id = 'opportunityModeBtn'; button.className = 'btn oppMode'; button.style.width = 'auto'; button.style.fontSize = '14px'; button.textContent = '基本面 × 技术面机会'; button.onclick = openOpportunity; top.querySelector('.controls').insertBefore(button, top.querySelector('.controls').firstChild);
    makePanel();
    fetch('opportunity-data.json', { cache: 'no-store' }).then(function (response) { if (!response.ok) throw new Error('opportunity-data.json ' + response.status); return response.json(); }).then(function (data) { state.data = data; buildOpportunityArrays(data); if (location.hash === '#opportunity') openOpportunity(); else if (document.getElementById('opportunityPanel').style.display === 'block') render(); }).catch(function (error) { console.error(error); button.title = 'Opportunity 数据加载失败'; });
    fetch('opportunity-performance.json', { cache: 'no-store' }).then(function (response) { if (!response.ok) throw new Error('opportunity-performance.json ' + response.status); return response.json(); }).then(function (data) { state.performance = data; if (state.data) renderPerformance(); }).catch(function (error) { console.error(error); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
}());
