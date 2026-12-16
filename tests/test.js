var S = require('../assets/calc.js');
function f(n){ return Number(n).toLocaleString('en-US'); }
var cases = [
  [30000000, 223490, 29160, 2244440],
  [40000000, 304450, 84620, 2935803],
  [50000000, 385410, 190620, 3571577],
  [60000000, 466430, 307420, 4195410]
];
cases.forEach(function(c){
  var r = S.calc({mode:'annual', annual:c[0], nontaxable:200000, family:1, kids:0, severance:'separate'});
  console.log((c[0]/1e4)+'만 ins '+f(r.insuranceTotal)+' (ref '+f(c[1])+') tax '+f(r.incomeTax)+' (ref '+f(c[2])+') net '+f(r.net)+' (ref '+f(c[3])+')');
});
// 비과세 0원 기준 (mysalary.kr: 5,000만, 본인1명 → 근로소득세 232,390, 실수령 3,506,207)
var r2 = S.calc({mode:'annual', annual:50000000, nontaxable:0, family:1, kids:0, severance:'separate'});
console.log('비과세0 5000만: np',f(r2.np),'hi',f(r2.hi),'lt',f(r2.lt),'ei',f(r2.ei),'tax',f(r2.incomeTax),'(ref 232,390) net',f(r2.net),'(ref 3,506,207)');
// 1억 (jungsanso: 4대보험 합계 717,030 / 소득세 986,720)
var r3 = S.calc({mode:'annual', annual:100000000, nontaxable:200000, family:1, kids:0, severance:'separate'});
console.log('1억: ins',f(r3.insuranceTotal),'(ref 717,030) tax',f(r3.incomeTax),'(ref 986,720) net',f(r3.net),'(ref 6,530,913)');
// 8천만 (ref ins 628,340 tax 610,230 net 5,367,077)
var r4 = S.calc({mode:'annual', annual:80000000, nontaxable:200000, family:1, kids:0, severance:'separate'});
console.log('8000만: ins',f(r4.insuranceTotal),'(ref 628,340) tax',f(r4.incomeTax),'(ref 610,230) net',f(r4.net),'(ref 5,367,077)');
// 퇴직금 포함
var r5 = S.calc({mode:'annual', annual:50000000, nontaxable:200000, family:4, kids:2, severance:'included'});
console.log('5000만 퇴직금포함 4인 자녀2:', JSON.stringify({m:r5.monthlyGross, tax:r5.incomeTax, net:r5.net}));
// 고액 연봉(표 상한 초과 구간)
[150000000, 300000000, 500000000].forEach(function(a){
  var r = S.calc({mode:'annual', annual:a, nontaxable:200000, family:2, kids:1, severance:'separate'});
  console.log((a/1e8)+'억: tax', f(r.incomeTax), 'net', f(r.net), 'rate', (r.effectiveRate*100).toFixed(1)+'%');
});
// 연속성 검증: 연봉 100만원 단위로 스캔해 실수령액이 급감하는 구간이 없는지
var prev=null, bad=[];
for (var a=12000000; a<=200000000; a+=1000000){
  var r = S.calc({mode:'annual', annual:a, nontaxable:200000, family:1, kids:0, severance:'separate'});
  if (prev && r.net < prev.net - 50000) bad.push([a, prev.net, r.net]);
  prev = r;
}
console.log('연속성 이상 구간:', bad.length, JSON.stringify(bad.slice(0,5)));
