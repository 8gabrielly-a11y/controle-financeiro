/* A conservative suggestion using the existing projection; never moves money. */
const FinanceSavings=(()=>{
 const cents=n=>Math.round(Number(n)*100);
 function suggest(data,month,reserve=500){
  const reference=(data.cashDate||data.today).slice(0,7),current=data.today.slice(0,7);
  if(!Number.isFinite(reserve)||reserve<0)return {blocked:'Informe uma margem válida para imprevistos.'};
  if(!data.cashKnown)return {blocked:'Informe seu saldo disponível em Meu dinheiro para calcular.'};
  if(month<current||month<reference)return {blocked:'Selecione o mês atual ou um mês futuro para planejar quanto guardar.'};
  let running=cents(data.cash),cursor=reference;const rows=[];
  // Keep the same carry-forward basis as the overview and inspect six months.
  for(let i=0;i<120&&cursor<=FinanceOverview.monthAt(month,5);i++,cursor=FinanceOverview.monthAt(cursor,1)){
   const p=FinanceOverview.period(data,cursor);running+=cents(p.delta);
   rows.push({...p,closing:running/100});
  }
  const future=rows.filter(p=>p.month>=month);
  if(future.length!==6)return {blocked:'O mês selecionado está fora do horizonte de planejamento.'};
  if(rows.some(p=>p.uncertain))return {blocked:'Complete os lançamentos pendentes e as rendas dos meses analisados antes de sugerir um valor.',rows:future};
  const lowest=future.reduce((a,b)=>a.closing<=b.closing?a:b),planned=Math.max(0,cents(lowest.closing)-cents(reserve))/100;
  const selected=future[0],fresh=data.cashDate===data.today;
  const now=month===current&&month===reference&&fresh?Math.min(planned,Math.max(0,cents(data.cash)-cents(selected.outflow)-cents(reserve))/100):0;
  return {now,planned,reserve,lowest,rows:future,fresh,referenceDate:data.cashDate,issues:[...new Set(rows.flatMap(p=>p.issues))]};
 }
 function simulate(rows,amount,monthly=false){
  if(!Number.isFinite(amount)||amount<0)throw Error('Informe um valor válido para guardar.');
  let accumulated=0;
  return rows.map((row,i)=>{const contribution=i===0||monthly?cents(amount):0;accumulated+=contribution;return {...row,contribution:contribution/100,totalSaved:accumulated/100,after:(cents(row.closing)-accumulated)/100,opening:(cents(row.closing)-cents(row.delta)-(accumulated-contribution))/100}});
 }
 return {suggest,simulate};
})();
if(typeof module!=='undefined')module.exports=FinanceSavings;
