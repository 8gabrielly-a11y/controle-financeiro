(()=>{'use strict';const $=id=>document.getElementById(id),money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
 const panel=document.createElement('div');panel.className='card';panel.innerHTML='<h3>Quanto posso guardar?</h3><label for="savingsReserve">Margem para imprevistos (R$)</label><input id="savingsReserve" type="number" min="0" step="0.01" value="500"><p class="hint">R$ 500 é uma margem inicial ajustável, não uma estimativa dos seus gastos. Este ajuste vale enquanto a página estiver aberta.</p><div id="savingsAdvice" role="status"></div><details><summary>Ver como a sugestão foi calculada</summary><div id="savingsDetails"></div></details><p class="hint">A análise usa os registros atuais e os fechamentos de seis meses. Gastos não lançados e a ordem dos recebimentos e vencimentos dentro do mês podem mudar o resultado. Nenhum dinheiro é transferido ou marcado como guardado automaticamente.</p>';
 $('goalList').before(panel);
 function render(){const data=window.financeProjectionData;if(!data)return;const out=$('savingsAdvice'),detail=$('savingsDetails');out.replaceChildren();detail.replaceChildren();const s=FinanceSavings.suggest(data,window.financeMonth,$('savingsReserve').value===''?NaN:Number($('savingsReserve').value));const line=(host,text)=>{const p=document.createElement('p');p.textContent=text;host.append(p)};
  if(s.blocked){line(out,s.blocked);return}
  line(out,'Pode separar agora, pela estimativa: '+money(s.now));line(out,'Possível aporte no mês selecionado, se as entradas previstas chegarem: '+money(s.planned));
  if(!s.planned)line(out,'Preserve seu saldo por enquanto: a projeção não deixa sobra acima da margem em todos os meses analisados.');
  if(!s.fresh)line(out,'Atualize o saldo em Meu dinheiro para calcular quanto pode separar agora. Saldo de referência: '+(s.referenceDate||'data não informada')+'.');
  line(detail,'Margem preservada: '+money(s.reserve)+'. A sobra é limitada pelo menor fechamento dos seis meses: '+money(s.lowest.closing)+' em '+s.lowest.month.split('-').reverse().join('/')+'.');
  for(const row of s.rows)line(detail,row.month.split('-').reverse().join('/')+' · fechamento antes de novo aporte: '+money(row.closing));
  for(const issue of s.issues)line(detail,issue);
 }
 $('savingsReserve').addEventListener('input',render);window.addEventListener('finance:projection-ready',render);render();
})();
