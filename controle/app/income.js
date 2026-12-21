/* Real income records use the same central Receitas collection as the projection. */
(()=>{'use strict';const $=id=>document.getElementById(id),money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n)||0);let editing=null,busy=false;
 const panel=document.createElement('div');panel.id='screen-income';panel.className='card module-page';panel.innerHTML='<h2>Entradas do mês</h2><p class="hint">Gerencie as entradas extras e as previsões deste mês.</p><a class="income-settings-link" href="#settings/income">Configurar rendas padrão</a><button type="button" class="button" id="incomeNew">Adicionar entrada extra</button><div id="realIncomeList" class="list" style="margin-top:16px"></div><div id="incomeEditor" hidden><h3 id="incomeEditorTitle">Nova renda</h3><label for="realIncomeName">Descrição da renda</label><input id="realIncomeName" maxlength="80" placeholder="Ex.: trabalho extra, comissão"><label for="realIncomeKind">Tipo de entrada</label><select id="realIncomeKind"><option value="salary">Salário</option><option value="scholarship">Bolsa</option><option value="subsidy">Subsídio</option><option value="other">Outras entradas</option></select><label for="realIncomeAmount">Valor previsto ou confirmado (R$)</label><input id="realIncomeAmount" type="number" inputmode="decimal" min="0.01" step="0.01"><label for="realIncomeRepeat">Repetição da renda</label><select id="realIncomeRepeat"><option value="once">Extra / variável só deste mês</option><option value="monthly_variable">Mensal, com valor estimado</option><option value="monthly">Mensal, com valor fixo</option></select><label for="realIncomeMonth">Primeiro mês da renda</label><input id="realIncomeMonth" type="month"><div id="incomeDurationFields"><label for="realIncomeDuration">Até quando receber?</label><select id="realIncomeDuration"><option value="open">Sem data de término</option><option value="period">Por um período</option></select><div id="incomeEndFields" hidden><label for="realIncomeEnd">Último mês de recebimento (inclusive)</label><input id="realIncomeEnd" type="month"><p class="hint">A renda entra até este mês e deixa de aparecer nos meses seguintes.</p></div></div><label for="realIncomeDayRule">Quando recebe?</label><select id="realIncomeDayRule"><option value="fixed">Dia específico</option><option value="ultimo_util">Último dia útil do mês</option><option value="5_util">5º dia útil</option><option value="a_confirmar">Data a confirmar</option></select><label for="realIncomeDay">Dia do recebimento (para dia específico)</label><input id="realIncomeDay" type="number" min="1" max="31"><p class="hint" id="incomeEditNote"></p><div class="actions"><button type="button" class="button" id="incomeSave">Salvar renda</button><button type="button" class="button secondary" id="incomeCancel">Cancelar</button></div></div><p id="realIncomeStatus" role="status" class="hint">Aguarde carregar as rendas da planilha.</p>';
 $('plan').append(panel);const defaults=document.createElement('div');defaults.id='screen-income-defaults';defaults.className='card module-page';defaults.innerHTML='<h2>Rendas padrão</h2><p class="hint">Este é o cadastro fixo, independente do mês consultado. Altere valor, regra de recebimento ou período aqui. Os valores recebidos são registrados em Meu dinheiro.</p><button type="button" class="button" id="incomeDefaultNew">Adicionar renda padrão</button><div id="defaultIncomeList" class="list"></div>';$('plan').append(defaults);const inline=document.createElement('section');
 inline.className='monthly-income';
 inline.innerHTML='<h3>Entradas do mês</h3><div id="monthlyIncomeRows" class="monthly-income-rows">Carregando entradas…</div><p id="monthlyIncomeStatus" class="hint" role="status"></p><div class="monthly-income-total" id="monthlyIncomeTotal"></div><a class="income-settings-link" href="#money/income">Adicionar ou gerenciar entradas extras</a>';
 $('settings-money').insertBefore(inline,$('cash').previousElementSibling);
 const facts=document.createElement('div');facts.className='money-facts';
 for(const id of ['income','cash','flashReloadDisplay','flash']){const input=$(id),label=input.previousElementSibling,row=document.createElement('div');row.className='money-fact';row.hidden=id==='income';row.append(label,input);facts.append(row)}
 inline.after(facts);facts.after($('setBalances'));
 const drafts=new Map();

 function renderMonthlyIncome(data,month){
   const host=$('monthlyIncomeRows');
   host.replaceChildren();
   const entries=FinanceOverview.incomeEntries(data,month);$('monthlyIncomeTotal').textContent='Total em dinheiro: '+money(entries.filter(e=>!e.flash).reduce((n,e)=>n+Number((e.actual||e.estimate).valor_previsto||0),0));
   if(!entries.length)host.textContent='Nenhuma entrada prevista neste mês.';

   for(const {estimate,actual,flash} of entries){
     const name=estimate.nome==='Renda mensal estimada'?'Salário':estimate.nome;
     const key=month+'|'+estimate.id;
     const form=document.createElement('form');
     form.className='monthly-income-row';
     const summary=document.createElement('div');
     const title=document.createElement('strong');
     title.textContent=name+(flash?' · benefício':'');
     const amount=document.createElement('span');
     amount.textContent=(actual?'Recebido: ':'Estimado: ')+money((actual||estimate).valor_previsto);
     summary.append(title,amount);
     if(actual){const confirmed=document.createElement('span');confirmed.className='monthly-income-confirmed';confirmed.textContent='✓ Confirmado';form.append(summary,confirmed);host.append(form);continue;}
     if(month>data.today.slice(0,7)){form.append(summary);host.append(form);continue;}

     const label=document.createElement('label');
     label.textContent='Valor real (R$)';
     const input=document.createElement('input');
     input.type='number';
     input.min='0';
     input.step='0.01';
     input.inputMode='decimal';
     input.required=true;
     input.setAttribute('aria-label','Valor real de '+name+' (R$)');
     input.placeholder='A informar';
     input.value=drafts.get(key)??estimate.valor_previsto??'';
     input.oninput=()=>drafts.set(key,input.value);
     label.append(input);

     const save=document.createElement('button');
     save.type='submit';
     save.className='button secondary';
     save.textContent='Salvar valor recebido';
     const toggle=document.createElement('button');toggle.type='button';toggle.className='income-actual-toggle';toggle.textContent='Informar valor recebido';toggle.setAttribute('aria-expanded','false');
     const dateLabel=document.createElement('label');dateLabel.textContent='Data do recebimento';const dateInput=document.createElement('input');dateInput.type='date';dateInput.required=true;dateInput.min=month+'-01';dateInput.max=[Statement.dueAt(month,31),data.today].sort()[0];dateInput.value=dateInput.max;dateLabel.append(dateInput);
     const editor=document.createElement('div');editor.className='monthly-income-editor';editor.hidden=true;editor.append(label,dateLabel,save);
     const cancel=document.createElement('button');cancel.type='button';cancel.className='button secondary';cancel.textContent='Cancelar';cancel.onclick=()=>{editor.hidden=true;toggle.setAttribute('aria-expanded','false')};editor.append(cancel);
     toggle.onclick=()=>{editor.hidden=!editor.hidden;toggle.setAttribute('aria-expanded',String(!editor.hidden));if(!editor.hidden)input.focus()};
     form.append(summary,toggle,editor);
     form.onsubmit=async event=>{
       event.preventDefault();
       if(busy||!form.reportValidity())return;
       if(FinanceOverview.incomeEntries(window.financeProjectionData,month).find(e=>e.estimate.id===estimate.id)?.actual){render();return;}
       const status=$('monthlyIncomeStatus');
       const value=Math.round(input.valueAsNumber*100)/100;
       busy=true;
       input.disabled=save.disabled=true;
       status.textContent='Salvando '+name+'…';
       try{
         const record={
           nome:estimate.nome,valor_previsto:value,dia_recebimento:String(Number(dateInput.value.slice(-2))),
           recorrencia:'once',inicio:month,fim:month,conta_id:FinanceOverview.actualPrefix+estimate.id,ativa:'true'
         };
         await window.financeSaveReceipt(record);
         drafts.delete(key);
         status.textContent='Valor real de '+name+' salvo.';
       }catch{
         status.textContent='Não foi possível salvar '+name+'. Tente novamente.';
       }finally{
         busy=false;
         input.disabled=save.disabled=false;
       }
     };
     host.append(form);
   }
 }

 function duration(){const monthly=$('realIncomeRepeat').value!=='once';$('incomeDurationFields').hidden=!monthly;$('incomeEndFields').hidden=!monthly||$('realIncomeDuration').value!=='period'}
 $('realIncomeDayRule').onchange=()=>{$('realIncomeDay').disabled=$('realIncomeDayRule').value!=='fixed'};
 $('realIncomeRepeat').addEventListener('change',duration);$('realIncomeDuration').addEventListener('change',duration);
 function showForm(record=null,standard=false){if(busy)return;editing=record;const inSettings=standard||location.hash==='#settings/income';(inSettings?defaults:panel).append($('incomeEditor'),$('realIncomeStatus'));$('realIncomeKind').value=FinanceIncome.kind(record||{nome:''},window.financeProjectionData?.receipts);$('realIncomeKind').disabled=String(record?.conta_id).startsWith('receita-mes:');$('incomeEditor').hidden=false;$('incomeEditorTitle').textContent=record?'Editar renda':'Nova renda';$('realIncomeName').value=record?.nome||'';$('realIncomeAmount').value=record?.valor_previsto??'';$('realIncomeRepeat').value=record?.recorrencia||(standard?'monthly_variable':'once');$('realIncomeRepeat').disabled=String(record?.conta_id).startsWith('receita-mes:');$('realIncomeMonth').value=record?.inicio||window.financeMonth;$('realIncomeMonth').disabled=String(record?.conta_id).startsWith('receita-mes:');$('realIncomeDuration').value=record?.fim&&record?.recorrencia!=='once'?'period':'open';$('realIncomeEnd').value=record?.fim||'';duration();$('realIncomeDayRule').value=['ultimo_util','5_util','a_confirmar'].includes(record?.dia_recebimento)?record.dia_recebimento:'fixed';$('realIncomeDayRule').onchange();$('realIncomeDay').value=/^\d+$/.test(record?.dia_recebimento||'')?record.dia_recebimento:'';$('incomeEditNote').textContent=record&&String(record.recorrencia).startsWith('monthly')?'Editar aqui altera o padrão mensal. Registre o valor recebido em Meu dinheiro.':'Deixe o dia em branco se a data ainda estiver a confirmar.';$('realIncomeStatus').textContent='';if(['ultimo_util','5_util'].includes(record?.dia_recebimento))$('incomeEditNote').textContent+=' Regra atual: '+FinanceOverview.receiptLabel(record.dia_recebimento)+'.';$('incomeEditor').scrollIntoView({block:'start',behavior:'smooth'})}
 function render(){const data=window.financeProjectionData;if(!data)return;const host=$('realIncomeList'),base=$('defaultIncomeList');host.replaceChildren();base.replaceChildren();
 function item(r,standard){const box=document.createElement('div');box.className='item income-row';const title=document.createElement('strong');title.textContent=(r.nome==='Renda mensal estimada'?(r.received?'Salário':'Salário estimado'):r.nome)+' · '+money(r.valor_previsto);const note=document.createElement('span');const monthly=String(r.recorrencia).startsWith('monthly'),override=String(r.conta_id).startsWith('receita-mes:');note.textContent=(r.received?'Recebido · confirmado':override?'Ajuste só deste mês':monthly?'Padrão mensal':'Entrada extra deste mês')+' · '+FinanceOverview.receiptLabel(r.dia_recebimento)+(standard?' · de '+r.inicio+(r.fim?' até '+r.fim:' · sem término'):'');box.append(title,note);const actions=document.createElement('div');actions.className='income-actions';
 if(!r.received&&(standard||!monthly)){const edit=document.createElement('button');edit.type='button';edit.className='button secondary';edit.textContent=standard?'Editar padrão':'Editar entrada';edit.onclick=()=>showForm(r,standard);actions.append(edit);}
 if(!r.received&&(standard||!monthly)){const remove=document.createElement('button');remove.type='button';remove.className='button secondary';remove.textContent=standard?'Excluir padrão':'Excluir entrada';remove.onclick=async()=>{if(busy||!await financeConfirmDelete(r.nome+' · '+money(r.valor_previsto),standard?'Exclui esta renda recorrente de todos os meses.':override?'O padrão mensal volta a ser considerado.':'Exclui esta entrada da projeção.'))return;busy=true;remove.disabled=true;try{await window.financeDeleteReceipt(r);$('incomeEditor').hidden=true;editing=null;render()}catch{$('realIncomeStatus').textContent='Não foi possível excluir a renda.';remove.disabled=false}finally{busy=false}};actions.append(remove)}box.append(actions);return box}
 const month=window.financeMonth;renderMonthlyIncome(data,month);const rows=FinanceOverview.incomeEntries(data,month).filter(entry=>!entry.flash).map(({estimate,actual})=>actual?{...estimate,valor_previsto:actual.valor_previsto,dia_recebimento:actual.dia_recebimento||estimate.dia_recebimento,received:true}:estimate);for(const group of FinanceIncome.groups(rows,data.receipts)){const h=document.createElement('h3');h.textContent=group.label+' · '+money(group.total);host.append(h);for(const r of group.rows)host.append(item(r,false))}if(!rows.length)host.textContent='Nenhuma entrada prevista neste mês.';
 const standards=data.receipts.filter(r=>r.ativa!==false&&r.ativa!=='false'&&String(r.recorrencia).startsWith('monthly')&&r.conta_id!=='beneficio:flash'&&!/flash/i.test(r.nome));for(const r of standards)base.append(item(r,true));if(!standards.length)base.textContent='Nenhuma renda padrão cadastrada.';if($('incomeEditor').hidden)$('realIncomeStatus').textContent='Dados carregados da planilha. O padrão só muda quando você edita e salva.';
 }
 $('incomeNew').onclick=()=>showForm();$('incomeDefaultNew').onclick=()=>showForm(null,true);$('incomeCancel').onclick=()=>{if(busy)return;$('incomeEditor').hidden=true;editing=null;render()};
 $('incomeSave').onclick=async()=>{if(busy)return;const name=$('realIncomeName').value.trim(),amount=Number($('realIncomeAmount').value),month=$('realIncomeMonth').value,day=$('realIncomeDayRule').value==='fixed'?$('realIncomeDay').value:'',repeat=$('realIncomeRepeat').value;const message=$('realIncomeStatus');if(!name||name.length>80||!Number.isFinite(amount)||amount<=0||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||day&&(!Number.isInteger(Number(day))||Number(day)<1||Number(day)>31)){message.textContent='Confira descrição, valor, mês e dia do recebimento.';return}const end=repeat==='once'?month:$('realIncomeDuration').value==='period'?$('realIncomeEnd').value:'';if(repeat!=='once'&&$('realIncomeDuration').value==='period'&&(!/^\d{4}-(0[1-9]|1[0-2])$/.test(end)||end<month)){message.textContent='Informe um último mês igual ou posterior ao início da renda.';return}const record={nome:name,valor_previsto:Math.round(amount*100)/100,dia_recebimento:$('realIncomeDayRule').value==='fixed'?(day||'a_confirmar'):$('realIncomeDayRule').value,recorrencia:repeat,inicio:month,fim:end,conta_id:String(editing?.conta_id).startsWith('receita-mes:')?editing.conta_id:'income-type:'+$('realIncomeKind').value,ativa:'true'};busy=true;$('incomeSave').disabled=true;message.textContent='Salvando renda…';try{await window.financeSaveReceipt(record,editing?.id);$('incomeEditor').hidden=true;editing=null;render();message.textContent='Renda salva na planilha e projeção atualizada.'}catch{message.textContent='Não foi possível salvar. Os valores continuam aqui para tentar novamente.'}finally{busy=false;$('incomeSave').disabled=false}};
 window.addEventListener('finance:projection-ready',render);if(window.financeProjectionData)render();
})();
