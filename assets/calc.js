/* 2026년 연봉 실수령액 계산 — 순수 계산 로직 (Node/브라우저 공용)
 *
 * 근거
 *  - 국민연금: 9.5%(근로자 4.75%), 기준소득월액 410,000~6,590,000원 (2026.7.1~2027.6.30 적용)
 *    국민연금법 제88조(2026년 9.5%부터 매년 0.5%p 인상)
 *  - 건강보험: 7.19%(근로자 3.595%) — 건강보험법 시행령 제44조, 2026년 건정심 의결
 *  - 장기요양보험: 보수월액의 0.9448%(근로자 0.4724%) — 노인장기요양보험법 시행령 제4조
 *    실무에서는 건강보험료 × 13.14%로 계산(0.9448 / 7.19)
 *  - 고용보험: 실업급여분 1.8% 중 근로자 0.9% — 고용보험 및 산업재해보상보험의 보험료징수 등에 관한 법률 시행령 제12조
 *  - 소득세: 국세청 근로소득 간이세액표(소득세법 시행령 별표2, 2026. 2. 27. 개정) 값을 그대로 사용
 *  - 지방소득세: 원천징수 소득세의 10% — 지방세법 제103조의13
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./table2026.js'));
  } else {
    root.SalaryCalc = factory(root.SalaryTaxTable2026);
  }
})(typeof self !== 'undefined' ? self : this, function (TABLE) {
  'use strict';

  var R = {
    npRate: 0.0475,          // 국민연금 근로자 부담
    npMin: 410000,           // 기준소득월액 하한
    npMax: 6590000,          // 기준소득월액 상한
    hiRate: 0.03595,         // 건강보험 근로자 부담 (총 7.19%의 50%)
    ltRate: 0.1314,          // 장기요양보험료율(건강보험료 대비)
    eiRate: 0.009,           // 고용보험 실업급여분 근로자 부담
    localRate: 0.1           // 개인지방소득세
  };

  var CHILD_CREDIT = { 1: 20830, 2: 45830, extra: 33330 };

  function floorTo(x, unit) { return Math.floor(x / unit) * unit; }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function num(n) { n = Number(n); return isFinite(n) ? n : 0; }

  /* ---------- 간이세액표 조회 ---------- */
  var rows = TABLE.rows;
  var STARTS = rows.map(function (r) { return r[0]; });

  function rowIndex(manwon) { // manwon: 월급여액(천원)
    var lo = 0, hi = STARTS.length - 1, ans = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (STARTS[mid] <= manwon) { ans = mid; lo = mid + 1; } else { hi = mid - 1; }
    }
    return ans;
  }

  // 월급여액 10,000천원 초과 구간 계산식(별표2 제6호 하단)
  function aboveTable(taxable, family) {
    var base = TABLE.at10m[family - 1] || 0;
    var from;
    if (taxable <= 14000000) { from = 10000000; return base + (taxable - from) * 0.98 * 0.35 + 25000; }
    if (taxable <= 28000000) { from = 14000000; return base + 1397000 + (taxable - from) * 0.98 * 0.38; }
    if (taxable <= 30000000) { from = 28000000; return base + 6610600 + (taxable - from) * 0.98 * 0.40; }
    if (taxable <= 45000000) { from = 30000000; return base + 7394600 + (taxable - from) * 0.40; }
    if (taxable <= 87000000) { from = 45000000; return base + 13394600 + (taxable - from) * 0.42; }
    from = 87000000; return base + 31034600 + (taxable - from) * 0.45;
  }

  function childCredit(kids) {
    kids = clamp(Math.floor(num(kids)), 0, 10);
    if (kids <= 0) return 0;
    if (kids === 1) return CHILD_CREDIT[1];
    if (kids === 2) return CHILD_CREDIT[2];
    return CHILD_CREDIT[2] + (kids - 2) * CHILD_CREDIT.extra;
  }

  /* 월 과세급여(비과세 제외)와 공제대상가족 수로 월 소득세를 구한다. */
  function monthlyIncomeTax(taxable, family, kids) {
    taxable = num(taxable);
    family = clamp(Math.floor(num(family) || 1), 1, 11);
    if (taxable <= 0) return 0;
    var tax;
    if (taxable < 770000) {
      tax = 0;
    } else if (taxable >= 10000000) {
      tax = aboveTable(taxable, family);
    } else {
      var i = rowIndex(taxable / 1000);
      tax = i < 0 ? 0 : rows[i][family] || 0;
    }
    tax -= childCredit(kids);
    if (tax < 0) tax = 0;
    return floorTo(tax, 10);
  }

  /* ---------- 4대보험(근로자 부담) ---------- */
  function insurance(taxable) {
    var npBase = clamp(floorTo(taxable, 1000), R.npMin, R.npMax); // 기준소득월액: 천원 미만 절사 후 상·하한
    var np = floorTo(npBase * R.npRate, 10);
    var hi = floorTo(taxable * R.hiRate, 10);
    var lt = floorTo(hi * R.ltRate, 10);
    var ei = floorTo(taxable * R.eiRate, 10);
    return {
      npBase: npBase,
      np: np, hi: hi, lt: lt, ei: ei,
      total: np + hi + lt + ei
    };
  }

  /* ---------- 전체 계산 ---------- */
  /* opts = { mode:'annual'|'monthly', annual, monthly, nontaxable, family, kids, severance:'separate'|'included' } */
  function calc(opts) {
    opts = opts || {};
    var mode = opts.mode === 'monthly' ? 'monthly' : 'annual';
    var severance = opts.severance === 'included' ? 'included' : 'separate';
    var annual = Math.max(0, Math.floor(num(opts.annual)));
    var monthly;
    var divisor = 12;

    if (mode === 'annual') {
      divisor = severance === 'included' ? 13 : 12;   // 퇴직금 포함이면 연봉의 1/13이 월급, 1/13은 퇴직금 적립분
      monthly = Math.floor(annual / divisor);
    } else {
      monthly = Math.max(0, Math.floor(num(opts.monthly)));
      annual = monthly * 12;
      divisor = 12;
    }

    var nontaxable = clamp(Math.floor(num(opts.nontaxable)), 0, monthly);
    var taxable = monthly - nontaxable;
    var family = clamp(Math.floor(num(opts.family) || 1), 1, 11);
    var kids = clamp(Math.floor(num(opts.kids)), 0, Math.max(0, family - 1));

    var ins = insurance(taxable);
    var incomeTax = monthlyIncomeTax(taxable, family, kids);
    var localTax = floorTo(incomeTax * R.localRate, 10);

    var taxTotal = incomeTax + localTax;
    var deductions = ins.total + taxTotal;
    var net = monthly - deductions;

    var out = {
      mode: mode,
      severance: severance,
      divisor: divisor,
      annualSalary: annual,
      monthlyGross: monthly,
      nontaxable: nontaxable,
      taxable: taxable,
      family: family,
      kids: kids,
      npBase: ins.npBase,
      np: ins.np,
      hi: ins.hi,
      lt: ins.lt,
      ei: ins.ei,
      insuranceTotal: ins.total,
      incomeTax: incomeTax,
      localTax: localTax,
      taxTotal: taxTotal,
      deductions: deductions,
      net: net,
      netAnnual: net * 12,
      annualGross: monthly * 12,
      annualDeductions: deductions * 12,
      annualTaxable: taxable * 12,
      effectiveRate: monthly > 0 ? deductions / monthly : 0,
      insuranceRate: monthly > 0 ? ins.total / monthly : 0,
      taxRate: monthly > 0 ? taxTotal / monthly : 0
    };
    return out;
  }

  /* 연봉 구간별 비교 — 같은 조건(부양가족·자녀·비과세·퇴직금)에서 연봉만 바꾼 결과 */
  function compareBands(opts, list) {
    var base = opts || {};
    return (list || []).map(function (annual) {
      var r = calc({
        mode: 'annual', annual: annual,
        nontaxable: base.nontaxable, family: base.family, kids: base.kids,
        severance: base.severance
      });
      return {
        annual: annual,
        monthlyGross: r.monthlyGross,
        deductions: r.deductions,
        net: r.net,
        netAnnual: r.netAnnual,
        insuranceTotal: r.insuranceTotal,
        taxTotal: r.taxTotal,
        effectiveRate: r.effectiveRate
      };
    });
  }

  var DEFAULT_BANDS = [];
  for (var a = 30000000; a <= 100000000; a += 5000000) DEFAULT_BANDS.push(a);

  return {
    RATE: R,
    calc: calc,
    compareBands: compareBands,
    monthlyIncomeTax: monthlyIncomeTax,
    insurance: insurance,
    DEFAULT_BANDS: DEFAULT_BANDS
  };
});
