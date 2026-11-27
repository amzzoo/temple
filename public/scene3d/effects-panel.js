import {EFFECTS} from './effects-config.js';
// 面板只调用本机效果模块，不拿 send/Room/cfg。
export function mountEffectsPanel(root,effects,t){
 let timer=null,pending={};const rows=[];
 function flush(){clearTimeout(timer);effects.configure(pending);pending={};update();}
 const readout=(param,value)=>t('fx_'+param)+' '+value+(param==='samples'?'×':'');
 const heading=document.createElement('h2'),note=document.createElement('p'),reset=document.createElement('button');note.className='envNote';reset.type='button';
 root.append(heading,note);
 for(const [id,label,param,min,max,step]of EFFECTS){
  const row=document.createElement('div');row.className='effectRow';
  const title=document.createElement('label'),toggle=document.createElement('input'),name=document.createElement('span');toggle.type='checkbox';toggle.id='effect-'+id;title.htmlFor=toggle.id;title.append(toggle,name);
  toggle.addEventListener('change',()=>{pending[id]={...pending[id],on:toggle.checked};flush();});
  row.append(title);root.append(row);
  if(!param){
   rows.push({id,label,toggle,name});
   continue;
  }
  if(Array.isArray(min)){
   const select=document.createElement('select');select.id='effect-'+id+'-value';
   for(const choice of min){const item=document.createElement('option');item.value=choice;select.append(item);}
   select.addEventListener('change',()=>{pending[id]={...pending[id],[param]:Number(select.value)};flush();});
   row.append(select);rows.push({id,label,param,toggle,name,select});
   continue;
  }
  const rangeLabel=document.createElement('label'),range=document.createElement('input'),value=document.createElement('output');
  const upperLimit=Math.min(max,effects.limits?.[id]??max);
  range.type='range';range.min=min;range.max=upperLimit;range.step=step;
  range.id='effect-'+id+'-value';rangeLabel.htmlFor=range.id;rangeLabel.append(value);
  toggle.disabled=upperLimit===min;
  row.append(rangeLabel,range);
  range.addEventListener('input',()=>{value.textContent=readout(param,range.value);pending[id]={...pending[id],[param]:Number(range.value)};clearTimeout(timer);timer=setTimeout(flush,160);});
  rows.push({id,label,param,toggle,name,range,value});
 }
 root.append(reset);reset.addEventListener('click',()=>{clearTimeout(timer);pending={};effects.reset();update();});
 function update(){const options=effects.options;heading.textContent=t('fx_title');note.textContent=t('fx_note');reset.textContent=t('fx_reset');
  for(const {id,label,param,toggle,name,range,value,select} of rows){
   toggle.checked=!toggle.disabled&&options[id].on;
   name.textContent=t(label);
   if(select){
    select.value=options[id][param];select.disabled=!toggle.checked;
    select.setAttribute('aria-label',t(label));
    for(const option of select.options){
     const choice=option.value;
     if(param==='bias')option.textContent=choice==='0'?t('fx_auto'):choice==='99'?t('fx_baseMip'):choice;
     else if(param==='pixelRatio')option.textContent=choice==='0'?t('fx_native'):choice+'×';
     else option.textContent=choice;
    }
   }
   if(!range)continue;
   range.value=options[id][param];
   range.disabled=!toggle.checked;
   range.setAttribute('aria-label',t(label)+' · '+t('fx_'+param));
   value.textContent=readout(param,range.value);
  }
 }update();return {update,dispose(){clearTimeout(timer);root.replaceChildren();}};
}
