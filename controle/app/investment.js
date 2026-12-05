/* Independent scenario engine. Never creates receipts, contributions or account balances. */
const FinanceInvestment=(()=>{
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const validMonth=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m||'');
 const index=m=>Number(m.slice(0,4))*12+Number(m.slice(5))-1;
 const at=n=>Math.floor(n/12)+'-'+String(n%12+1).padStart(2,'0');
 function simulate(c){
  if(!validMonth(c.start)||!validMonth(c.end)||c.end<c.start||index(c.end)-index(c.start)>359)throw Error('Escolha um período de até 30 anos, com término após o início.');
  for(const [key,label] of [['initial','Saldo inicial'],['monthly','Aporte mensal'],['rate','Taxa anual'],['discount','Desconto']])if(!Number.isFinite(c[key])||c[key]<0)throw Error(label+' deve ser um número igual ou maior que zero.');
  if(c.rate>100||c.discount>100)throw Error('A taxa anual e o desconto devem estar entre 0 e 100%.');
  if(!['cdi','fixed'].includes(c.mode)||!['start','end'].includes(c.timing))throw Error('Confira o tipo de rendimento e o momento do aporte.');
  if(c.mode==='cdi'&&(!Number.isFinite(c.percent)||c.percent<0||c.percent>1000))throw Error('Informe o percentual do CDI entre 0 e 1.000%.');
  const changes=c.overrides||{};for(const [month,amount] of Object.entries(changes))if(!validMonth(month)||month<c.start||month>c.end||!Number.isFinite(amount)||amount<0)throw Error('Confira os meses e valores dos aportes diferentes.');
  const monthlyRate=c.mode==='cdi'?Math.pow(1+Math.expm1(Math.log1p(c.rate/100)/252)*c.percent/100,21)-1:Math.expm1(Math.log1p(c.rate/100)/12);
  let balance=round(c.initial),principal=round(c.initial);const rows=[];
  for(let i=index(c.start);i<=index(c.end);i++){
   const month=at(i),contribution=round(changes[month]??c.monthly),opening=balance;
   const earnings=round((balance+(c.timing==='start'?contribution:0))*monthlyRate);
   principal=round(principal+contribution);balance=round(balance+contribution+earnings);
   if(!Number.isFinite(balance)||balance>1e15)throw Error('O resultado excede o limite da simulação. Reduza o prazo ou os valores.');
   const profit=round(balance-principal),discount=round(Math.max(0,profit)*c.discount/100);
   rows.push({month,opening,contribution,earnings,principal,profit,gross:balance,discount,net:round(balance-discount)});
  }
  return {rows,monthlyRate,last:rows.at(-1)};
 }
 function parseOverrides(text){const out={};for(const line of String(text||'').split('\n').map(s=>s.trim()).filter(Boolean)){const parts=line.split(';');if(parts.length!==2||!validMonth(parts[0].trim()))throw Error('Use uma linha por aporte: 2027-03;700,00');const raw=parts[1].trim(),amount=Number(raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw);if(raw===''||!Number.isFinite(amount)||amount<0)throw Error('Confira o valor do aporte: '+line);const month=parts[0].trim();if(Object.hasOwn(out,month))throw Error('Mês repetido nos aportes: '+month);out[month]=round(amount)}return out}
 return {simulate,parseOverrides};
})();
if(typeof module!=='undefined')module.exports=FinanceInvestment;
