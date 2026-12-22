const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');const c={console};c.window=c;vm.createContext(c);for(const p of ['statement','billing','payment-model','overview','income-model','budget'])vm.runInContext(fs.readFileSync('controle/app/'+p+'.js','utf8'),c);
const data={cashDate:'2027-01-20',today:'2027-01-20',cash:99999,cashKnown:true,contributions:[],payments:[],cards:[{id:'nu',name:'Nubank',close:2,due:9}],records:[{id:'vivo',description:'Vivo',value:150,category:'Moradia',payment:'Cartão de crédito',card:'Nubank',date:'2026-12-07',month:'2027-01',installments:1},{id:'cash',description:'Pix',value:100,payment:'Conta',date:'2027-01-05',month:'2027-01'}],bills:[{id:'rent',name:'Aluguel',amount:1000,day:20,repeat:'monthly',month:'2026-11'}],receipts:[{id:'salary',nome:'Renda mensal estimada',valor_previsto:2500,recorrencia:'monthly_variable',inicio:'2026-11',dia_recebimento:'5'},{id:'bolsa',nome:'Bolsa integral',valor_previsto:1000,recorrencia:'monthly',inicio:'2026-11',fim:'2027-02',dia_recebimento:'ultimo_util'},{id:'extra',nome:'13º',valor_previsto:900,recorrencia:'once',inicio:'2027-01',fim:'2027-01'},{id:'flash',nome:'Flash',valor_previsto:500,conta_id:'beneficio:flash',recorrencia:'monthly',inicio:'2026-11'}]};
c.d=data;let result=vm.runInContext("FinanceBudget.month(d,'2027-01')",c);assert.equal(result.income,3500);assert.equal(result.extras,900);assert.equal(result.salary,2500);assert.equal(result.cards,150);assert.equal(result.life,1100);assert.equal(result.spending,1250);assert.equal(result.free,2250);assert.equal(result.flash,500);
// Drill-down uses the same income entries and included expenses as the displayed totals.
assert.equal(result.details.recurring.reduce((n,e)=>n+Number((e.actual||e.estimate).valor_previsto),0),result.income);
assert.equal(result.details.extras.reduce((n,e)=>n+Number((e.actual||e.estimate).valor_previsto),0),result.extras);
assert.equal(result.details.period.dueRows.filter(r=>r.included&&r.kind==='cartao').reduce((n,r)=>n+r.amount,0),result.cards);
assert.equal(result.details.period.dueRows.filter(r=>r.included&&r.kind==='conta').reduce((n,r)=>n+r.amount,0)+result.details.period.directRecords.reduce((n,r)=>n+r.value,0),result.life);
data.contributions.push({cofrinho_id:'car',data:'2027-01-12',tipo:'aporte',valor:125},{cofrinho_id:'car',data:'2027-01-22',tipo:'retirada',valor:25});
const savings=vm.runInContext("FinanceBudget.month(d,'2027-01')",c);
assert.equal(savings.saving,100);assert.equal(savings.details.period.contributions.length,2);
assert.equal(vm.runInContext("FinanceOverview.period(d,'2027-01').contributions.length",c),1);
data.contributions=[];
// Actual income date overrides the estimate for the selected month only.
data.receipts.push({id:'real-extra',nome:'13º',valor_previsto:910,recorrencia:'once',inicio:'2027-01',fim:'2027-01',conta_id:'receita-real:extra',dia_recebimento:'19'});
let period=vm.runInContext("FinanceOverview.period(d,'2027-01')",c);
assert.equal(period.receipts.some(r=>r.id==='extra'),false); // already inside the reference balance
data.receipts.at(-1).dia_recebimento='21';
period=vm.runInContext("FinanceOverview.period(d,'2027-01')",c);
assert.equal(period.receipts.find(r=>r.id==='extra').valor_previsto,910);
assert.equal(period.receipts.find(r=>r.id==='extra').received,true);
assert.equal(period.receipts.find(r=>r.id==='extra').dia_recebimento,'21');
assert.equal(vm.runInContext("FinanceBudget.month(d,'2027-01').extras",c),910);
assert.equal(vm.runInContext("FinanceOverview.period(d,'2027-02').receipts.some(r=>r.id==='extra')",c),false);
data.receipts.pop();
const snapshot=JSON.stringify(data);vm.runInContext("FinanceBudget.forecast(d,'2027-01')",c);assert.equal(JSON.stringify(data),snapshot);assert.equal(vm.runInContext("FinanceBudget.month(d,'2027-03').income",c),2500);
data.receipts.push({id:'adjusted',nome:'Salário de janeiro',valor_previsto:2700,recorrencia:'once',inicio:'2027-01',fim:'2027-01',conta_id:'receita-mes:salary'});assert.equal(vm.runInContext("FinanceBudget.month(d,'2027-01').income",c),3700);
assert.throws(()=>vm.runInContext('FinanceBudget.validate({cards:30,life:60,saving:20,threshold:1500})',c));
data.receipts=[];assert.equal(vm.runInContext("FinanceBudget.month(d,'2027-01').cardsPct",c),null);
console.log('PASS: full-month allocation, no card/living double count, recurring vs extra income, benefits excluded, finite scholarships, monthly overrides, zero income and no mutations.');

// Current cash uses confirmed movements through today and the same cash-expense cutoff as the forecast.
const actualData={
 cash:1000,cashKnown:true,cashDate:'2026-12-19',today:'2026-12-21',cards:[{id:'nu',name:'Nubank'}],bills:[{id:'rent',name:'Aluguel'}],
 receipts:[
  {id:'a',nome:'Venda',valor_previsto:120,recorrencia:'once',inicio:'2026-12',dia_recebimento:'20'},
  {id:'a-real',conta_id:'receita-real:a',valor_previsto:100,recorrencia:'once',inicio:'2026-12',dia_recebimento:'20'},
  {id:'b',nome:'Subsídio',valor_previsto:344,recorrencia:'once',inicio:'2026-12',dia_recebimento:'21'},
  {id:'c',nome:'Flash',valor_previsto:500,recorrencia:'once',inicio:'2026-12',conta_id:'beneficio:flash'},
  {id:'c-real',conta_id:'receita-real:c',valor_previsto:500,recorrencia:'once',inicio:'2026-12',dia_recebimento:'20'},
  {id:'d',nome:'Outra entrada',valor_previsto:100,recorrencia:'once',inicio:'2026-12',dia_recebimento:'30'},
  {id:'d-real',conta_id:'receita-real:d',valor_previsto:100,recorrencia:'once',inicio:'2026-12',dia_recebimento:'30'},
 ],
 payments:[
  {conta_a_pagar_id:'cartao:nu:2026-12',data_vencimento:'2026-12-09',pago_em:'2026-12-20',valor_pago:250,status:'pago'},
  {conta_a_pagar_id:'cartao:nu:2026-12',data_vencimento:'2026-12-09',pago_em:'2026-12-20',valor_pago:200,status:'pago'},
  {conta_a_pagar_id:'cartao:nu:2026-12',data_vencimento:'2026-12-09',pago_em:'2026-12-20',valor_pago:200,status:'registrado'},
  {conta_a_pagar_id:'rent',data_vencimento:'2026-12-20',pago_em:'2026-12-19',valor_pago:1000,status:'pago'},
  {conta_a_pagar_id:'loan',data_vencimento:'2026-12-21',valor_pago:300,status:'a_confirmar'},
 ],
 records:[{payment:'Conta',date:'2026-12-20',value:50},{payment:'Dinheiro',date:'2026-12-19',value:20},{payment:'Cartão de crédito',date:'2026-12-21',value:300},{payment:'Flash',date:'2026-12-20',value:40},{payment:'Conta',date:'2026-12-22',value:80}],
 contributions:[{tipo:'aporte',data:'2026-12-21',valor:100},{tipo:'retirada',data:'2026-12-21',valor:20}]
};
c.actualData=actualData;
const current=vm.runInContext('FinanceOverview.currentCash(actualData)',c);
assert.equal(current.value,750);assert.equal(current.receipts.length,1);assert.equal(current.payments.length,1);assert.equal(current.direct.length,2);assert.equal(current.contributions.length,2);
assert.equal(vm.runInContext('FinanceOverview.currentCash({...actualData,cashKnown:false}).value',c),null);
console.log('PASS: calculated current cash separates confirmed movements from pending estimates and counts direct expenses consistently with the forecast.');

// Confirmed receipts without an exact date remain in estimated cash, and a cash reimbursement
// for a Flash purchase is not itself a Flash benefit.
actualData.receipts.push(
 {id:'reimbursement',nome:'Reembolso compra Flash recebido no Santander',valor_previsto:125,recorrencia:'once',inicio:'2026-12',dia_recebimento:'a_confirmar',conta_id:'income-type:other'},
 {id:'reimbursement-real',conta_id:'receita-real:reimbursement',valor_previsto:125,recorrencia:'once',inicio:'2026-12',dia_recebimento:'a_confirmar'},
 {id:'bonus',nome:'13º',valor_previsto:300,recorrencia:'once',inicio:'2026-12',dia_recebimento:'a_confirmar'},
 {id:'bonus-real',conta_id:'receita-real:bonus',valor_previsto:300,recorrencia:'once',inicio:'2026-12',dia_recebimento:'a_confirmar'}
);
const reconciled=vm.runInContext('FinanceOverview.currentCash(actualData)',c);
assert.equal(reconciled.value,1175);
assert.equal(reconciled.undatedReceipts.length,2);
assert.equal(vm.runInContext("FinanceOverview.receiptsForMonth(actualData,'2026-12').find(r=>r.id==='reimbursement').received",c),true);
assert.equal(vm.runInContext("FinanceOverview.incomeEntries(actualData,'2026-12').filter(e=>e.flash).length",c),1);
console.log('PASS: undated confirmed income is included and flagged; reimbursements are classified as actual money.');

// A confirmed receipt can carry a known latest possible date without inventing an exact day.
actualData.receipts.find(r=>r.id==='reimbursement-real').dia_recebimento='ate:21';
actualData.receipts.find(r=>r.id==='bonus-real').dia_recebimento='ate:21';
assert.equal(vm.runInContext("FinanceOverview.receiptDate('2026-12','ate:21')",c),'2026-12-21');
assert.match(vm.runInContext("FinanceOverview.receiptLabel('ate:21')",c),/recebido até dia 21/);
const reconciledSnapshot=vm.runInContext("FinanceOverview.currentCash({...actualData,cash:1000,cashDate:'2026-12-22',today:'2026-12-22',records:[],contributions:[]})",c);
assert.equal(reconciledSnapshot.value,1000);
assert.equal(reconciledSnapshot.undatedReceipts.length,0);
assert.equal(vm.runInContext("FinanceOverview.period({...actualData,cashDate:'2026-12-22',today:'2026-12-22',cards:[],bills:[],records:[],contributions:[]},'2026-12').receipts.some(r=>r.id==='reimbursement'||r.id==='bonus')",c),false);
console.log('PASS: receipts confirmed by the balance date are not added twice.');
