/* A correction replaces the canonical monthly payment instead of adding a second one. */
const FinancePayments=(()=>{
 function find(records,key,date){const month=String(date).slice(0,7),rows=records.filter(p=>p.conta_a_pagar_id===key&&String(p.data_vencimento).slice(0,7)===month);return [...rows].reverse().find(p=>p.status==='pago')||[...rows].reverse().find(p=>p.status==='pendente'||p.status==='a_confirmar')||null}
 function record(key,due,amount,paidDate){if(!Number.isFinite(amount)||Math.round(amount*100)<1||!/^\d{4}-\d{2}-\d{2}$/.test(paidDate))throw Error('Informe o valor efetivamente pago e a data do pagamento.');return {conta_a_pagar_id:key,data_vencimento:due,pago_em:paidDate,valor_pago:Math.round(amount*100)/100,status:'pago'}}
 return {find,record};
})();
if(typeof module!=='undefined')module.exports=FinancePayments;
