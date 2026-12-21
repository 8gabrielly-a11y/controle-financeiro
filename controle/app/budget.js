/* Monthly allocation: card purchases are never also counted as outside-card living costs. */
const FinanceBudget=(()=>{
 const round=n=>Math.round(n*100)/100;
 function defaults(){return {cards:30,life:50,saving:20,threshold:1500}}
 function validate(c){for(const k of ['cards','life','saving'])if(!Number.isFinite(c[k])||c[k]<0||c[k]>100)throw Error('As metas devem estar entre 0 e 100%.');if(Math.abs(c.cards+c.life+c.saving-100)>.01)throw Error('As três metas devem somar 100%.');if(!Number.isFinite(c.threshold)||c.threshold<=0)throw Error('Informe um valor positivo para acompanhar as faturas.');return c}
 function regular(r,all){if(String(r.conta_id).startsWith('receita-mes:')){const parent=all.find(p=>p.id===r.conta_id.slice(12));return !!parent&&String(parent.recorrencia).startsWith('monthly')}return String(r.recorrencia).startsWith('monthly')}
 function month(data,ym,settings=defaults()){
  validate(settings);const full=FinanceOverview.period({...data,cashDate:FinanceOverview.monthAt(ym,-1)+'-01'},ym);
  const entries=FinanceOverview.incomeEntries(data,ym).filter(e=>!e.flash);
  const recurringEntries=entries.filter(e=>regular(e.estimate,data.receipts)),extraEntries=entries.filter(e=>!regular(e.estimate,data.receipts));
  const income=round(recurringEntries.reduce((n,e)=>n+Number((e.actual||e.estimate).valor_previsto||0),0));
  const salary=round(entries.filter(e=>FinanceIncome.kind(e.estimate,data.receipts)==='salary').reduce((n,e)=>n+Number((e.actual||e.estimate).valor_previsto||0),0));
  const cards=full.cards,life=round(full.bills+full.direct),saving=full.goals,spending=round(cards+life),free=round(income-spending-saving);
  const pct=n=>income>0?n/income*100:null;
  return {month:ym,income,salary,extras:round(full.income-income),cards,life,saving,spending,free,committed:pct(spending),cardsPct:pct(cards),salaryCardsPct:salary>0?cards/salary*100:null,lifePct:pct(life),savingPct:pct(saving),goalAmount:round(income*settings.saving/100),cardLimit:round(income*settings.cards/100),lifeLimit:round(income*settings.life/100),issues:full.issues,flash:full.flash,details:{period:full,recurring:recurringEntries,extras:extraEntries}};
 }
 function forecast(data,start,settings=defaults(),count=18){validate(settings);const rows=[];for(let i=0;i<count;i++){const ym=FinanceOverview.monthAt(start,i),m=month(data,ym,settings);const predicted=round(FinanceOverview.invoiceRows(data,ym).reduce((n,r)=>n+r.amount,0));rows.push({...m,cards:predicted,cardsPct:m.income>0?predicted/m.income*100:null})}return {rows,firstBelow:rows.find(r=>r.cards<settings.threshold)||null,firstWithin:rows.find(r=>r.income>0&&r.cards<=r.cardLimit)||null}}
 return {defaults,validate,month,forecast};
})();
if(typeof module!=='undefined')module.exports=FinanceBudget;
