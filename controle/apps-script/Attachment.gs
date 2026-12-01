/* Called only inside financeApi's owner check and script lock. */
function importAttachment_(input){
 const cards=readCollection_('cartoes'),card=cards.find(c=>c.id===input.cardId&&c.ativo!=='false'),due=String(input.dueDate||'');
 if(!card||!due||!AttachmentRows.validDate(due)||!Array.isArray(input.rows)||!input.rows.length||input.rows.length>500)throw Error('Confira cartão, vencimento e quantidade de lançamentos (até 500).');
 const known=readCollection_('lancamentos'),rows=AttachmentRows.number(input.rows);rows.filter(r=>r.include===true).forEach(AttachmentRows.validate);let created=0,skipped=0;const selected=[];
 for(const raw of rows){if(raw.include!==true)continue;const row=AttachmentRows.validate(raw),match=AttachmentRows.classify(row,known,card,due),id=stableUUID('attachment|'+card.id+'|'+due+'|'+AttachmentRows.fingerprint(row)+'|'+row.occurrence);if(match.status==='existing'||known.some(r=>r.id===id)){skipped++;continue}
 const previous=match.status==='projection'?Statement.meta(match.record.observacao):null;
 const title=row.title.replace(/\s*-?\s*Parcela\s+\d+\s*(?:\/|de)\s*\d+\s*$/i,'')+(row.total>1?' - Parcela '+row.current+'/'+row.total:'');
 const category=row.type==='pagamento'?'Pagamento de fatura':row.type==='saldo_anterior'?'Saldo anterior':row.type==='encargo'?'Encargos':previous?match.record.categoria||'':'';
 const data={dueDate:due,current:row.current,total:row.total,type:row.type,recurrence:row.recurrence||previous?.recurrence||'',purchaseKey:previous?.purchaseKey||'attachment|'+AttachmentRows.title(row.title)+'|'+(row.date||'')+'|'+row.total+'|'+row.occurrence,source:'Anexo revisado: '+String(row.source||'arquivo').slice(0,100),originalTitle:previous?.recurrence==='monthly'?(previous.originalTitle||match.record.descricao):title,originalDate:row.date,originalAmount:String(row.amount),sourceLine:row.sourceLine||'',attachmentOccurrence:row.occurrence,note:'Leitura do anexo revisada antes da importação.'};
 const record={id,criado_em:new Date().toISOString(),data_compra:row.date,descricao:title,valor:row.amount,categoria:category,forma_pagamento:'Cartão de crédito',conta_id:'',cartao_id:card.nome,parcelas:row.total,mes_override:due.slice(0,7),status:row.date&&category?'completo':'incompleto',observacao:Statement.note(data)};
 upsert_('lancamentos',record,'ignore');known.push(record);selected.push(row);created++;
 }
 return {ok:true,created,skipped,month:due.slice(0,7),sheetSynced:true,summary:Statement.summary(selected.map(r=>({...r,category:''})))};
}
