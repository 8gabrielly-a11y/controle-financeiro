/* Classification only: the original receipt amounts and monthly overrides remain canonical. */
const FinanceIncome=(()=>{
 const labels={salary:'Salário',scholarship:'Bolsas',subsidy:'Subsídios',other:'Outras entradas'};
 function kind(record={},all=[]){if(String(record.conta_id).startsWith('receita-mes:')){const original=(all||[]).find(r=>r.id===record.conta_id.slice(12));if(original)return kind(original,all)}const explicit=String(record.conta_id||'').replace('income-type:','');if(labels[explicit])return explicit;const name=String(record.nome||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(/13|decimo|bonifica|extra/.test(name))return 'other';if(/salario/.test(name)||name==='renda mensal estimada')return 'salary';if(/bolsa/.test(name))return 'scholarship';if(/subsidio/.test(name))return 'subsidy';return 'other'}
 function groups(rows,all){return Object.entries(labels).map(([key,label])=>{const items=rows.filter(r=>kind(r,all)===key);return {key,label,rows:items,total:Math.round(items.reduce((n,r)=>n+Math.round(Number(r.valor_previsto||0)*100),0))/100}}).filter(g=>g.rows.length)}
 return {kind,groups};
})();
if(typeof module!=='undefined')module.exports=FinanceIncome;
