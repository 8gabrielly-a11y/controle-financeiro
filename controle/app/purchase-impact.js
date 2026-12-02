/* Temporary purchase scenarios share the overview's cash basis and monthly totals. */
const FinancePurchaseImpact=(()=>{
 const cents=n=>Math.round(Number(n)*100),cash=n=>Math.round(n)/100;
 function calculate(data,{amount,date,parts=1,card=null,reserve=500}){
  if(!Number.isFinite(amount)||amount<=0||!Number.isInteger(parts)||parts<1||parts>60||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date||!Number.isFinite(reserve)||reserve<0)throw Error('Confira valor, data, parcelas (até 60) e margem para imprevistos.');
  if(!card&&parts!==1)throw Error('Parcelamento exige cartão de crédito.');
  if(date<data.today||date<(data.cashDate||data.today))throw Error('Use uma data atual ou futura, posterior ou igual ao saldo informado.');
  const schedule=card?Billing.schedule({amount,purchaseDate:date,installments:parts,closingDay:card.close,dueDay:card.due}):[{number:1,amount:cash(cents(amount)),dueDate:date}];
  const start=(data.cashDate||data.today).slice(0,7),last=schedule.at(-1).dueDate.slice(0,7),first= date.slice(0,7),until=FinanceOverview.monthAt(last,1),rows=[];
  let running=data.cashKnown?cents(data.cash):null,total=0;
  for(let month=start,i=0;i<120&&(month<=until||month<FinanceOverview.monthAt(first,5));month=FinanceOverview.monthAt(month,1),i++){
   const p=FinanceOverview.period(data,month),charge=schedule.filter(x=>x.dueDate.slice(0,7)===month).reduce((n,x)=>n+cents(x.amount),0);
   if(running!==null)running+=cents(p.delta);total+=charge;
   if(month>=first)rows.push({...p,charge:cash(charge),accumulated:cash(total),before:running===null?null:cash(running),after:running===null?null:cash(running-total),resultAfter:cash(cents(p.delta)-charge)});
  }
  return {rows,schedule,amount:cash(cents(amount)),reserve,referenceDate:data.cashDate,uncertain:rows.some(r=>r.uncertain),issues:[...new Set(rows.flatMap(r=>r.issues))],cashKnown:data.cashKnown};
 }
 return {calculate};
})();
if(typeof module!=='undefined')module.exports=FinancePurchaseImpact;
