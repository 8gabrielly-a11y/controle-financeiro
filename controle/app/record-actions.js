/* Exclusion is persisted before the record leaves the live model. */
window.financeConfirmDelete=(title,note='')=>new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.style.cssText='max-width:420px;width:calc(100% - 32px);border:1px solid #b8cbd8;border-radius:16px;padding:22px;color:#192c43';
 const heading=document.createElement('h2');heading.id='deleteHeading';heading.textContent='Excluir lançamento?';dialog.setAttribute('aria-labelledby',heading.id);
 const text=document.createElement('p');text.textContent=title;const hint=document.createElement('p');hint.className='hint';hint.textContent=note||'O lançamento sairá das listas e dos cálculos em todos os seus aparelhos.';
 const actions=document.createElement('div');actions.className='actions';const cancel=document.createElement('button');cancel.type='button';cancel.className='button secondary';cancel.textContent='Cancelar';const confirm=document.createElement('button');confirm.type='button';confirm.className='button';confirm.style.background='#a72b34';confirm.textContent='Sim, excluir';
 const finish=value=>{dialog.close();dialog.remove();resolve(value)};cancel.onclick=()=>finish(false);confirm.onclick=()=>finish(true);dialog.oncancel=e=>{e.preventDefault();finish(false)};actions.append(cancel,confirm);dialog.append(heading,text,hint,actions);document.body.append(dialog);dialog.showModal();cancel.focus();
});
