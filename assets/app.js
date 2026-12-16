/* UI 글루 코드 — 계산은 assets/calc.js */
(function () {
  'use strict';

  var SC = window.SalaryCalc;
  var $ = function (id) { return document.getElementById(id); };

  function won(n) {
    if (!isFinite(n)) n = 0;
    return Math.round(n).toString().replace(/\B(?=(?:\d{3})+(?!\d))/g, ',');
  }
  function wonUnit(n) { return won(n) + '원'; }
  function digits(v) { return String(v == null ? '' : v).replace(/[^0-9]/g, ''); }
  function pct(x) { return (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  function manLabel(n) {
    if (!n) return '0';
    if (n >= 100000000 && n % 100000000 === 0) return (n / 100000000) + '억';
    return won(n / 10000) + '만';
  }

  var state = {
    mode: 'annual',
    amount: 50000000,
    nontaxable: 200000,
    family: 1,
    kids: 0,
    severance: 'separate'
  };

  /* ---------------- 숫자 입력 ---------------- */
  function bindNumberInput(el, key, onDone) {
    if (!el) return;
    el.addEventListener('input', function () {
      var d = digits(el.value).replace(/^0+(?=\d)/, '');
      el.value = d ? won(Number(d)) : '';
      state[key] = d ? Number(d) : 0;
      // 커서를 끝으로
      try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
      onDone && onDone();
    });
    el.addEventListener('blur', function () {
      el.value = won(state[key]);
      onDone && onDone();
    });
  }

  /* ---------------- 빠른 선택 버튼 ---------------- */
  function refreshQuick() {
    var wrap = document.querySelector('.quick[data-target="amount"]');
    if (!wrap) return;
    var isMonthly = state.mode === 'monthly';
    Array.prototype.forEach.call(wrap.querySelectorAll('button'), function (b) {
      var annual = Number(b.getAttribute('data-value'));
      var v = isMonthly ? Math.round(annual / 12 / 10000) * 10000 : annual;
      b.setAttribute('data-set', v);
      b.textContent = manLabel(v);
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.quick button') : null;
    if (!b) return;
    var wrap = b.closest('.quick');
    var target = wrap && wrap.getAttribute('data-target');
    if (target !== 'amount' && target !== 'nontaxable') return;
    var v = Number(b.getAttribute('data-set') || b.getAttribute('data-value'));
    if (target === 'amount') {
      state.amount = v;
      $('amount').value = won(v);
    } else {
      state.nontaxable = v;
      $('nontaxable').value = won(v);
    }
    render();
  });

  /* ---------------- 입력 기준(연봉/월급) ---------------- */
  function setMode(mode, convert) {
    var prev = state.mode;
    state.mode = mode;
    if (convert && prev !== mode) {
      var div = state.severance === 'included' ? 13 : 12;
      state.amount = mode === 'monthly'
        ? Math.floor(state.amount / div)
        : Math.floor(state.amount * div);
    }
    var label = $('amountLabel');
    label.innerHTML = mode === 'monthly'
      ? '월급 <span class="hint">(세전, 월 지급액)</span>'
      : '연봉 <span class="hint">(세전, 상여 포함 연간 총액)</span>';
    $('amount').value = won(state.amount);
    $('sev-separate').disabled = mode === 'monthly';
    $('sev-included').disabled = mode === 'monthly';
    document.querySelectorAll('#salary-form .field').forEach(function (f) {
      if (f.querySelector('#sev-separate')) f.style.opacity = mode === 'monthly' ? '.55' : '';
    });
    $('sevNote').textContent = mode === 'monthly'
      ? '월급으로 계산할 때는 퇴직금 포함 여부를 쓰지 않습니다(월급 × 12 = 연간 급여).'
      : '연봉에 퇴직금이 포함된 계약이면 월급은 연봉 ÷ 13이고, 1개월분은 퇴직금으로 적립됩니다.';
    $('amountNote').textContent = mode === 'monthly'
      ? '월 세전 급여를 넣으세요. 연간 금액은 ×12로 계산합니다.'
      : '월급으로 계산할 때는 월 세전 급여를 넣으세요. 연간 금액은 ×12로 계산합니다.';
    refreshQuick();
    render();
  }

  /* ---------------- 스테퍼 ---------------- */
  function bindStepper(minusId, plusId, outId, key, min, max) {
    function paint() {
      $(outId).textContent = state[key] + '명';
      $(minusId).disabled = state[key] <= min;
      $(plusId).disabled = state[key] >= max();
    }
    $(minusId).addEventListener('click', function () {
      state[key] = Math.max(min, state[key] - 1);
      if (key === 'family' && state.kids > Math.max(0, state.family - 1)) state.kids = Math.max(0, state.family - 1);
      paintKids(); paint(); render();
    });
    $(plusId).addEventListener('click', function () {
      state[key] = Math.min(max(), state[key] + 1);
      paint(); render();
    });
    return paint;
  }
  var paintFamily, paintKids;
  function paintKids() {
    $('kidsOut').textContent = state.kids + '명';
    $('kidsMinus').disabled = state.kids <= 0;
    $('kidsPlus').disabled = state.kids >= Math.max(0, state.family - 1);
  }

  /* ---------------- 렌더 ---------------- */
  function currentOpts() {
    return {
      mode: state.mode,
      annual: state.amount,
      monthly: state.amount,
      nontaxable: state.nontaxable,
      family: state.family,
      kids: state.kids,
      severance: state.severance
    };
  }

  function render() {
    var r = SC.calc(currentOpts());

    $('netMonthly').textContent = won(r.net);
    $('grossMonthly').textContent = wonUnit(r.monthlyGross);
    $('deductMonthly').textContent = wonUnit(r.deductions);
    $('netAnnual').textContent = wonUnit(r.netAnnual);
    $('deductAnnual').textContent = wonUnit(r.annualDeductions);

    $('rNp').textContent = wonUnit(r.np);
    $('rHi').textContent = wonUnit(r.hi);
    $('rLt').textContent = wonUnit(r.lt);
    $('rEi').textContent = wonUnit(r.ei);
    $('rIncomeTax').textContent = wonUnit(r.incomeTax);
    $('rLocalTax').textContent = wonUnit(r.localTax);

    $('barLabel').textContent = pct(r.effectiveRate);
    $('barFill').style.width = Math.min(100, r.effectiveRate * 100).toFixed(1) + '%';

    /* 안내 문구 */
    var tips = [];
    if (state.mode === 'annual' && state.severance === 'included') {
      tips.push('<strong>퇴직금 포함</strong> 계약으로 보고 연봉 ÷ 13을 월급으로 계산했습니다. 1개월분(' + wonUnit(Math.floor(r.annualSalary / 13)) + ')은 퇴직금으로 적립됩니다.');
    }
    if (r.npBase >= SC.RATE.npMax) {
      tips.push('<strong>국민연금 상한</strong>에 걸려 기준소득월액이 659만 원으로 제한됩니다. 근로자 부담은 월 ' + wonUnit(r.np) + '이 최대입니다.');
    }
    if (r.taxable > 0 && r.taxable < 770000) {
      tips.push('이 구간은 간이세액표에 세액이 없어 <strong>소득세가 0원</strong>입니다(지방소득세도 0원).');
    }
    if (state.kids > 0) {
      var credit = state.kids === 1 ? 20830 : state.kids === 2 ? 45830 : 45830 + (state.kids - 2) * 33330;
      tips.push('8~20세 자녀 ' + state.kids + '명 <strong>세액공제 ' + wonUnit(credit) + '</strong>을 표 세액에서 뺐습니다.');
    }
    if (!tips.length) {
      tips.push('2026년 국민연금 요율은 9.5%(근로자 4.75%)로, 2025년 9.0%에서 0.5%포인트 올랐습니다.');
    }
    $('rTip').innerHTML = tips.join('<br>');

    /* 항목별 내역 */
    var divTxt = state.mode === 'annual'
      ? (state.severance === 'included' ? '연봉 ÷ 13' : '연봉 ÷ 12')
      : '입력한 월급';
    var rows = [
      ['세전 월급여', r.monthlyGross, divTxt, r.annualSalary],
      ['비과세액 (식대 등)', r.nontaxable, r.nontaxable > 0 ? '입력값 · 월 20만 원까지 식대 비과세' : '없음'],
      ['과세 급여 (보수월액)', r.taxable, '세전 월급 − 비과세'],
      ['국민연금', r.np, '기준소득월액 ' + won(r.npBase) + '원 × 4.75%'],
      ['건강보험', r.hi, '과세 급여 × 3.595% (총 7.19%의 절반)'],
      ['장기요양보험', r.lt, '건강보험료 × 13.14%'],
      ['고용보험', r.ei, '과세 급여 × 0.9% (실업급여분)'],
      ['4대보험 소계', r.insuranceTotal, '근로자 부담 합계']
    ];
    var html = rows.map(function (row) {
      var year = row.length > 3 ? row[3] : row[1] * 12;
      return '<tr><th scope="row" style="text-align:left;font-weight:600">' + row[0] +
        '</th><td>' + wonUnit(row[1]) + '</td><td>' + wonUnit(year) +
        '</td><td class="rate" style="text-align:left">' + row[2] + '</td></tr>';
    }).join('');
    html += '<tr class="total"><th scope="row" style="text-align:left">소득세 (간이세액표)</th><td>' + wonUnit(r.incomeTax) +
      '</td><td>' + wonUnit(r.incomeTax * 12) + '</td><td class="rate" style="text-align:left">공제대상가족 ' + r.family + '명 기준</td></tr>';
    html += '<tr><th scope="row" style="text-align:left;font-weight:600">지방소득세</th><td>' + wonUnit(r.localTax) +
      '</td><td>' + wonUnit(r.localTax * 12) + '</td><td class="rate" style="text-align:left">소득세 × 10%</td></tr>';
    html += '<tr class="total"><th scope="row" style="text-align:left">공제 합계</th><td>' + wonUnit(r.deductions) +
      '</td><td>' + wonUnit(r.annualDeductions) + '</td><td class="rate" style="text-align:left">세전 월급의 ' + pct(r.effectiveRate) + '</td></tr>';
    html += '<tr class="total"><th scope="row" style="text-align:left">실수령액</th><td class="num-strong">' + wonUnit(r.net) +
      '</td><td class="num-strong">' + wonUnit(r.netAnnual) + '</td><td class="rate" style="text-align:left">세전 월급 − 공제 합계</td></tr>';
    $('detailBody').innerHTML = html;
    $('detailCap').textContent = '2026년 요율 · 부양가족 ' + r.family + '명 · 자녀 ' + r.kids + '명 · 비과세 ' + manLabel(r.nontaxable) + '원 기준';

    renderBands(r);
  }

  function renderBands(r) {
    var bands = SC.compareBands({
      nontaxable: state.nontaxable, family: state.family, kids: state.kids, severance: state.severance
    }, SC.DEFAULT_BANDS);

    var target = r.annualSalary || (state.mode === 'annual' ? state.amount : state.amount * 12);
    var bestIdx = 0, bestGap = Infinity;
    bands.forEach(function (b, i) {
      var gap = Math.abs(b.annual - target);
      if (gap < bestGap) { bestGap = gap; bestIdx = i; }
    });

    $('bandBody').innerHTML = bands.map(function (b, i) {
      var active = i === bestIdx && gapOk(b, target) ? ' class="is-active"' : '';
      return '<tr' + active + '><th scope="row" style="text-align:left;font-weight:600">' + manLabel(b.annual) + '원</th>' +
        '<td>' + won(b.monthlyGross) + '</td>' +
        '<td>' + won(b.insuranceTotal) + '</td>' +
        '<td>' + won(b.taxTotal) + '</td>' +
        '<td class="num-strong">' + won(b.net) + '</td>' +
        '<td>' + won(b.netAnnual) + '</td>' +
        '<td>' + pct(b.effectiveRate) + '</td></tr>';
    }).join('');

    function gapOk(b, t) { return Math.abs(b.annual - t) <= 2500000; }
    $('bandCap').textContent = '비과세 ' + manLabel(state.nontaxable) + ' · 부양가족 ' + state.family + '명 · 자녀 ' +
      state.kids + '명 · 퇴직금 ' + (state.severance === 'included' ? '포함(÷13)' : '별도') + ' 기준 (단위: 원)';
  }

  /* ---------------- 공유 ---------------- */
  function shareUrl() {
    var p = new URLSearchParams();
    p.set('mode', state.mode);
    p.set('a', String(state.amount));
    p.set('n', String(state.nontaxable));
    p.set('f', String(state.family));
    p.set('k', String(state.kids));
    p.set('s', state.severance);
    return location.origin + location.pathname + '?' + p.toString();
  }

  function setStatus(msg) {
    var el = $('shareStatus');
    el.textContent = msg;
    clearTimeout(setStatus._t);
    setStatus._t = setTimeout(function () { el.textContent = ''; }, 3200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }

  $('copyBtn').addEventListener('click', function () {
    var r = SC.calc(currentOpts());
    var txt = [
      '[2026년 연봉 실수령액]',
      '세전 월급 ' + wonUnit(r.monthlyGross) + ' (연봉 ' + wonUnit(r.annualSalary) + ')',
      '월 실수령액 ' + wonUnit(r.net) + ' / 연 실수령액 ' + wonUnit(r.netAnnual),
      '공제 합계 ' + wonUnit(r.deductions) + ' (4대보험 ' + wonUnit(r.insuranceTotal) + ' · 소득세 ' + wonUnit(r.incomeTax) + ' · 지방소득세 ' + wonUnit(r.localTax) + ')',
      '조건: 부양가족 ' + r.family + '명, 20세 이하 자녀 ' + r.kids + '명, 비과세 ' + wonUnit(r.nontaxable) +
        ', 퇴직금 ' + (r.severance === 'included' ? '포함' : '별도'),
      '계산: ' + location.origin + location.pathname
    ].join('\n');
    copyText(txt).then(function () { setStatus('결과를 복사했습니다. 메신저에 붙여 넣어 보세요.'); },
      function () { setStatus('복사가 막혀 있습니다. 화면의 금액을 직접 선택해 복사해 주세요.'); });
  });

  $('linkBtn').addEventListener('click', function () {
    copyText(shareUrl()).then(function () { setStatus('조건이 담긴 링크를 복사했습니다.'); },
      function () { setStatus('링크 복사가 막혀 있습니다. 주소창의 주소를 복사해 주세요.'); });
  });

  /* ---------------- 초기화 ---------------- */
  function readQuery() {
    var p = new URLSearchParams(location.search);
    if (!p.toString()) return;
    if (p.get('mode') === 'monthly') state.mode = 'monthly';
    ['a', 'n', 'f', 'k'].forEach(function (key) {
      if (!p.get(key)) return;
      var v = Number(digits(p.get(key)));
      if (!isFinite(v)) return;
      if (key === 'a') state.amount = v;
      if (key === 'n') state.nontaxable = v;
      if (key === 'f') state.family = Math.min(11, Math.max(1, Math.round(v)));
      if (key === 'k') state.kids = Math.min(5, Math.max(0, Math.round(v)));
    });
    if (p.get('s') === 'included') state.severance = 'included';
    if (state.kids > state.family - 1) state.kids = Math.max(0, state.family - 1);
  }

  function init() {
    readQuery();

    $('mode-annual').checked = state.mode === 'annual';
    $('mode-monthly').checked = state.mode === 'monthly';
    $('sev-separate').checked = state.severance !== 'included';
    $('sev-included').checked = state.severance === 'included';
    $('amount').value = won(state.amount);
    $('nontaxable').value = won(state.nontaxable);

    $('amountLabel').innerHTML = state.mode === 'monthly'
      ? '월급 <span class="hint">(세전, 월 지급액)</span>'
      : '연봉 <span class="hint">(세전, 상여 포함 연간 총액)</span>';

    bindNumberInput($('amount'), 'amount', render);
    bindNumberInput($('nontaxable'), 'nontaxable', render);

    paintFamily = bindStepper('familyMinus', 'familyPlus', 'familyOut', 'family', 1, function () { return 11; });
    paintKids = bindStepper('kidsMinus', 'kidsPlus', 'kidsOut', 'kids', 0, function () { return Math.max(0, state.family - 1); });
    paintFamily(); paintKids();

    Array.prototype.forEach.call(document.querySelectorAll('input[name="inputMode"]'), function (el) {
      el.addEventListener('change', function () { if (el.checked) setMode(el.value, true); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="severance"]'), function (el) {
      el.addEventListener('change', function () {
        if (!el.checked) return;
        state.severance = el.value;
        render();
      });
    });

    refreshQuick();
    setMode(state.mode, false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
