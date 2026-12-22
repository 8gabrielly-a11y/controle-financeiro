/* Monthly cash projection. Amounts are rounded in cents, and benefits stay separate. */
const FinanceOverview=(()=>{
  const cents=n=>Math.round((Number(n)||0)*100),cash=n=>Math.round(n)/100;
  const monthNumber=m=>Number(m.slice(0,4))*12+Number(m.slice(5))-1;
  const monthAt=(month,n)=>{const k=monthNumber(month)+n;return Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0')};
  const active=x=>x.ativa!==false&&x.ativa!=='false';
  function eligible(x,month){return active(x)&&(!x.inicio||String(x.inicio).slice(0,7)<=month)&&(!x.fim||month<=String(x.fim).slice(0,7))&&(String(x.recorrencia).startsWith('monthly')||String(x.inicio).slice(0,7)===month)}
  const dueAt=(month,day)=>Number.isInteger(Number(day))&&Number(day)>=1&&Number(day)<=31?Statement.dueAt(month,Number(day)):'';
  function invoiceRows(data,month){
    return data.cards.map(card=>{const records=data.records.filter(r=>r.value!==null&&r.payment==='Cartão de crédito'&&r.card?.toLowerCase()===card.name.toLowerCase());const entries=[];
      for(const r of records){try{const imported=Statement.schedule(r,card,data.records,month);const schedule=imported||Billing.schedule({amount:r.value,purchaseDate:r.date,installments:r.installments,closingDay:card.close,dueDay:card.due});entries.push(...schedule.filter(x=>x.dueDate.slice(0,7)===month))}catch{}}
      const invoiceAmount=cash(entries.reduce((n,e)=>n+cents(e.amount),0));return {id:'cartao:'+card.id+':'+month,name:'Fatura '+card.name,kind:'cartao',amount:Math.max(0,invoiceAmount),credit:Math.min(0,invoiceAmount),date:entries[0]?.dueDate||dueAt(month,card.due),estimated:entries.some(x=>x.projected),hasEntries:entries.length>0};
    }).filter(x=>x.hasEntries);
  }
  function receiptLabel(rule){if(/^ate:\d{1,2}$/.test(String(rule)))return 'recebido até dia '+String(rule).slice(4)+' (data exata não informada)';return rule==='ultimo_util'?'último dia útil do mês':rule==='5_util'?'5º dia útil':rule==='a_confirmar'||!rule?'data a confirmar':'dia '+rule}
  function receiptDate(month,rule){if(/^ate:\d{1,2}$/.test(String(rule)))return dueAt(month,Number(String(rule).slice(4)));if(rule==='ultimo_util'||rule==='5_util'){const [y,m]=month.split('-').map(Number);let day=rule==='ultimo_util'?new Date(Date.UTC(y,m,0)).getUTCDate():1,count=0;for(;day>0&&day<=31;day+=rule==='ultimo_util'?-1:1){const date=new Date(Date.UTC(y,m-1,day));if(date.getUTCMonth()!==m-1)break;if(date.getUTCDay()!==0&&date.getUTCDay()!==6){count++;if(rule==='ultimo_util'||count===5)return dueAt(month,day)}}return ''}return dueAt(month,rule)}
  const actualPrefix='receita-real:';
  const isFlash=r=>r.conta_id==='beneficio:flash'||(!String(r.conta_id||'').startsWith('income-type:')&&/^(?:recarga\s+|benefício\s+)?flash\b/i.test(String(r.nome||'').trim()));
  function incomeEntries(data,month){
    const rows=(data.receipts||[]).filter(r=>eligible(r,month));
    const adjustments=new Set();
    const actuals=new Map();
    for(const row of rows){
      const account=String(row.conta_id);
      if(account.startsWith('receita-mes:'))adjustments.add(account.slice('receita-mes:'.length));
      if(account.startsWith(actualPrefix))actuals.set(account.slice(actualPrefix.length),row);
    }
    return rows.filter(r=>!String(r.conta_id).startsWith(actualPrefix)&&!adjustments.has(r.id))
      .map(estimate=>({estimate,actual:actuals.get(estimate.id),flash:isFlash(estimate)}));
  }
  function effectiveReceipt({estimate,actual}){
    return actual?{...estimate,valor_previsto:actual.valor_previsto,dia_recebimento:actual.dia_recebimento||estimate.dia_recebimento,received:true}:estimate;
  }
  function receiptsForMonth(data,month){
    return incomeEntries(data,month).filter(entry=>!entry.flash).map(effectiveReceipt);
  }
  function period(data,month){
    const referenceDate=data.cashDate||data.today,referenceMonth=referenceDate.slice(0,7),remaining=month===referenceMonth,issues=[];
    const receipts=receiptsForMonth(data,month);
    const futureReceipts=receipts.filter(x=>{if(!remaining)return true;const date=receiptDate(month,x.dia_recebimento);return !date||date>referenceDate});
    // The reference balance already contains prior receipts; do not add a full salary twice.
    if(futureReceipts.some(x=>!x.received&&!receiptDate(month,x.dia_recebimento)))issues.push('Há entradas previstas com data a confirmar. Elas entram no total do mês, mas podem chegar depois dos vencimentos.');
    if(remaining&&futureReceipts.some(x=>x.received&&!receiptDate(month,x.dia_recebimento)))issues.push('Há recebimentos confirmados sem data exata. São considerados após o saldo informado até a conciliação.');
    if(futureReceipts.some(x=>['ultimo_util','5_util'].includes(x.dia_recebimento)))issues.push('Datas em dias úteis são estimadas de segunda a sexta, sem feriados. Você pode conferir a regra de recebimento nas rendas padrão.');
    const income=cash(futureReceipts.reduce((n,r)=>n+cents(r.valor_previsto),0));
    const paid=(key)=>{const p=typeof FinancePayments!=='undefined'?FinancePayments.find(data.payments,key,month):[...data.payments].reverse().find(p=>p.conta_a_pagar_id===key&&String(p.data_vencimento).slice(0,7)===month&&p.status==='pago');return p?.status==='pago'?p:null};
    const allBills=data.bills.filter(b=>(!b.month||b.month<=month)&&(!b.end||month<=b.end)&&(String(b.repeat).startsWith('monthly')||b.month===month));
    const dueRows=[...allBills.map(b=>({id:b.id,name:b.name,kind:'conta',amount:b.amount,date:dueAt(month,b.day),estimated:b.repeat==='monthly_variable'})),...invoiceRows(data,month)].map(row=>{
      const payment=paid(row.id);const actual=payment&&Number.isFinite(Number(payment.valor_pago))?Number(payment.valor_pago):row.amount;
      const included=!remaining||!payment||Boolean(payment.pago_em&&payment.pago_em>referenceDate);
      return {...row,payment,amount:actual,included,excludedReason:included?'':'Já pago e refletido no dinheiro informado'};
    });
    const included=dueRows.filter(x=>x.included),bills=cash(included.filter(x=>x.kind==='conta').reduce((n,x)=>n+cents(x.amount),0)),cards=cash(included.filter(x=>x.kind==='cartao').reduce((n,x)=>n+cents(x.amount),0));
    const cashRecords=data.records.filter(r=>r.month===month&&(r.payment==='Conta'||r.payment==='Dinheiro')&&(!remaining||r.date&&r.date>=referenceDate));
    const directRecords=cashRecords.filter(x=>x.value!==null);
    const direct=cash(directRecords.reduce((n,r)=>n+cents(r.value),0));
    const contributions=(data.contributions||[]).filter(r=>r.data?.slice(0,7)===month&&(!remaining||r.data>=referenceDate));
    const goals=cash(contributions.reduce((n,r)=>n+(r.tipo==='retirada'?-1:1)*cents(r.valor),0));
    const outflow=cash(cents(bills)+cents(cards)+cents(direct)+cents(goals)),delta=cash(cents(income)-cents(outflow));
    const unknown=data.records.filter(r=>(r.month===month||!r.month)&&(r.value===null||!Number.isFinite(Number(r.value))||!r.payment||r.payment==='Cartão de crédito'&&(!r.card||!r.installments||!r.date&&!r.importData||!data.cards.some(c=>c.name.toLowerCase()===r.card.toLowerCase()))));
    if(unknown.length)issues.push(unknown.length+' lançamento(s) podem alterar os valores por falta de valor, pagamento ou cartão.');
    if(included.some(x=>!x.date))issues.push('Há compromissos sem vencimento informado. Os valores já estão reservados.');
    const unconfirmed=allBills.filter(b=>!paid(b.id)&&data.payments.some(p=>p.conta_a_pagar_id===b.id&&String(p.data_vencimento).slice(0,7)===month&&p.status==='a_confirmar'));
    if(unconfirmed.length)issues.push('Há pagamento(s) do mês a confirmar; foram considerados como compromisso.');
    if(!receipts.length&&!remaining)issues.push('Renda deste mês ainda não cadastrada.');
    const benefit=incomeEntries(data,month).filter(entry=>entry.flash).map(effectiveReceipt);
    const flash=cash(benefit.reduce((n,r)=>n+cents(r.valor_previsto),0));
    return {month,remaining,referenceDate,income,bills,cards,direct,directRecords,contributions,goals,outflow,delta,dueRows,receipts:futureReceipts,flash,issues,uncertain:unknown.length>0||!remaining&&!receipts.length};
  }
  // Reconcile the reported balance with confirmed movements. Undated confirmed receipts
  // are included on the same basis as the month-end forecast, and flagged for reconciliation.
  function currentCash(data){
    const referenceDate=data.cashDate||data.today,today=data.today,receipts=[],payments=[],direct=[],contributions=[];
    const after=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>referenceDate&&d<=today;
    const valid=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n));
    if(!data.cashKnown||!today||referenceDate>today)return {value:null,referenceDate,today,receipts,payments,direct,contributions};
    const months=new Set((data.receipts||[]).filter(r=>String(r.conta_id).startsWith(actualPrefix)).map(r=>String(r.inicio).slice(0,7)));
    for(const month of months){if(!/^\d{4}-\d{2}$/.test(month))continue;for(const e of incomeEntries(data,month)){
      if(e.flash||!e.actual||!valid(e.actual.valor_previsto))continue;
      const date=receiptDate(month,e.actual.dia_recebimento||e.estimate.dia_recebimento);const undated=!date&&month>=referenceDate.slice(0,7)&&month<=today.slice(0,7);if(after(date)||undated)receipts.push({name:e.estimate.nome,date,amount:Number(e.actual.valor_previsto),undated});
    }}
    const canonical=new Map(),historical=[];
    for(const p of data.payments||[]){if(p.status==='pago')canonical.set(p.conta_a_pagar_id+'|'+String(p.data_vencimento).slice(0,7),p);else if(p.status==='registrado')historical.push(p)}
    const seen=new Set();
    for(const p of [...canonical.values(),...historical]){
      if(!after(p.pago_em)||!valid(p.valor_pago))continue;
      const key=[p.conta_a_pagar_id,String(p.data_vencimento).slice(0,7),p.pago_em,cents(p.valor_pago)].join('|');if(seen.has(key))continue;seen.add(key);
      const card=(data.cards||[]).find(c=>p.conta_a_pagar_id===('cartao:'+c.id+':'+String(p.data_vencimento).slice(0,7)));
      const bill=(data.bills||[]).find(b=>b.id===p.conta_a_pagar_id);
      payments.push({name:card?'Fatura '+card.name:bill?.name||(String(p.conta_a_pagar_id).startsWith('cartao:')?'Fatura de cartão':'Conta paga'),date:p.pago_em,amount:Number(p.valor_pago)});
    }
    for(const r of data.records||[]){if(['Conta','Dinheiro'].includes(r.payment)&&r.date&&r.date>=referenceDate&&r.date<=today&&valid(r.value))direct.push(r)}
    for(const r of data.contributions||[]){if(r.data&&r.data>=referenceDate&&r.data<=today&&valid(r.valor))contributions.push(r)}
    const value=cash(cents(data.cash)+receipts.reduce((n,r)=>n+cents(r.amount),0)-payments.reduce((n,r)=>n+cents(r.amount),0)-direct.reduce((n,r)=>n+cents(r.value),0)-contributions.reduce((n,r)=>n+(r.tipo==='retirada'?-1:1)*cents(r.valor),0));
    return {value,referenceDate,today,receipts,payments,direct,contributions,undatedReceipts:receipts.filter(r=>r.undated)};
  }
  function calculate(data,selectedMonth){
    const referenceDate=data.cashDate||data.today,referenceMonth=referenceDate.slice(0,7),selected=period(data,selectedMonth);let running=data.cashKnown?cents(data.cash):null;const distance=monthNumber(selectedMonth)-monthNumber(referenceMonth),count=Math.max(6,Math.min(120,distance)),timeline=[];
    for(let i=0;i<=count;i++){const p=period(data,monthAt(referenceMonth,i));if(running!==null)running+=cents(p.delta);const entry={...p,closing:running===null?null:cash(running)};timeline.push(entry)}
    const selectedEntry=timeline.find(x=>x.month===selectedMonth);const closing=selectedEntry?.closing??null;
    return {selected,closing,monthlyResult:selected.delta,opening:selected.remaining&&data.cashKnown?data.cash:null,referenceDate,referenceMonth,timeline:timeline.slice(0,7),cashKnown:data.cashKnown,carryIn:selected.remaining?(data.cashKnown?data.cash:null):selectedEntry&&closing!==null?cash(cents(closing)-cents(selected.delta)):null};
  }
  return {calculate,period,currentCash,invoiceRows,monthAt,incomeEntries,actualPrefix,receiptsForMonth,receiptLabel,receiptDate};
})();
if(typeof window!=='undefined')window.FinanceOverview=FinanceOverview;
