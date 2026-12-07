const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const quickIds=['shadowH','shadowL','solidH','solidL'],candleIds=[0,1,2].flatMap(i=>['o','h','l','c'].map(k=>`k${i}${k}`)),allIds=[...quickIds,...candleIds,'p','targetH','targetL'];
let mode='candles',side='long',params={...DEFAULT_PARAMS};
const paramKeys=Object.keys(DEFAULT_PARAMS);
try{const saved=JSON.parse(localStorage.getItem('f1-params')||'null');if(saved&&!validateParams(saved))params={...saved}}catch{}
function fillParams(){paramKeys.forEach(k=>$('param-'+k).value=params[k])}
function applyParams(next){
  const error=validateParams(next);if(error){$('paramMessage').textContent=error;return}
  params={...next};let saved=true;try{localStorage.setItem('f1-params',JSON.stringify(params))}catch{saved=false}
  fillParams();render();$('paramMessage').textContent=saved?'已套用並儲存於此瀏覽器。':'已套用；瀏覽器無法儲存，關閉後可能不會保留。';
}
$('applyParams').onclick=()=>applyParams(Object.fromEntries(paramKeys.map(k=>[k,$('param-'+k).value.trim()===''?NaN:Number($('param-'+k).value)])));
$('resetParams').onclick=()=>applyParams({...DEFAULT_PARAMS});
paramKeys.forEach(k=>$('param-'+k).addEventListener('input',()=>{$('paramMessage').textContent='尚未套用，計算仍使用上方目前參數。'}));
fillParams();
const row=(label,n,cls='',sub='')=>`<div class="row"><div>${label}</div><div class="right"><div class="value ${cls}">${fmt(n)}</div>${sub?`<div class="sub">${sub}</div>`:''}</div></div>`;
function render(){
  const custom=paramKeys.some(k=>params[k]!==DEFAULT_PARAMS[k]);
  $('activeParams').textContent=`${custom?'自訂':'預設'}參數｜影線 ${params.shadow}・實體 ${params.solid}・停利 ${params.tp1} / ${params.tp2}・停損 ${params.stop}`;
  $('ruleText').innerHTML=`① 影線差 &lt; ${params.shadow}：使用影線上下界。<br>② 影線差 ≥ ${params.shadow}、實體差 &lt; ${params.solid}：使用實體上下界。<br>③ 影線差 ≥ ${params.shadow}、實體差 ≥ ${params.solid}：顯示「不建議進場」，上下界與多空價位仍照常試算。<br><br>做多：成交價 −${params.stop} 停損；進場前最低 +${params.tp1}／+${params.tp2} 停利。<br>做空：成交價 +${params.stop} 停損；進場前最高 −${params.tp1}／−${params.tp2} 停利。`;

  const values=Object.fromEntries(allIds.map(id=>[id,$(id).value.trim()]));
  try{localStorage.setItem('f1-v2',JSON.stringify({values,mode,side}))}catch{}
  ['candles','quick'].forEach(id=>$(id).setAttribute('aria-pressed',mode===id));
  $('candleFields').hidden=mode!=='candles';$('quickFields').hidden=mode!=='quick';
  ['long','short'].forEach(id=>$(id).setAttribute('aria-pressed',side===id));
  let v=mode==='candles'?deriveCandles([0,1,2].map(i=>Object.fromEntries(['o','h','l','c'].map(k=>[k,values[`k${i}${k}`]])))):Object.fromEntries(quickIds.map(id=>[id,values[id]]));
  const boundaryError=v.error;
  const r=boundaryError?{error:boundaryError}:calculate({...v,p:1},side,params);
  $('derived').innerHTML=mode==='candles'&&!r.error?`<div class="derived"><span>影線最高 <b>${fmt(v.shadowH)}</b></span><span>影線最低 <b>${fmt(v.shadowL)}</b></span><span>實體最高 <b>${fmt(v.solidH)}</b></span><span>實體最低 <b>${fmt(v.solidL)}</b></span></div>`:'';
  if(r.error){$('boundary').innerHTML=`<div class="status error">${r.error}</div>`;$('results').innerHTML='<div class="empty">填妥前三根K棒或快速模式的高低價，先確認上下界。</div>';return}
  $('boundary').innerHTML=`<div class="metrics">影線差 <b>${fmt(r.shadow)}</b>　實體差 <b>${fmt(r.solid)}</b></div>`+(r.blocked?`<div class="status warn">不建議進場<br>影線差 ≥ ${params.shadow}，實體差 ≥ ${params.solid}。<br>下列為實體參考上下界。</div>`:`<div class="status">${r.useShadow?`影線差 < ${params.shadow}，採用影線邊界。`:`影線差 ≥ ${params.shadow}，採用實體邊界。`}</div>`)+`<div class="boundaries"><span>${r.blocked?'參考上界 UB':'上界 UB'}<b>${fmt(r.upper)}</b></span><span>${r.blocked?'參考下界 LB':'下界 LB'}<b>${fmt(r.lower)}</b></span></div>`;
  if(!values.p||!Number.isFinite(Number(values.p))||Number(values.p)<=0){$('results').innerHTML='<div class="empty">輸入進場價後，即可計算停損與停利。</div>';return}
  const p=Number(values.p),long=side==='long';
  let html=row('停損線',p+(long?-params.stop:params.stop),'stop')+row('獲利100點參考',p+(long?100:-100));
  const targetKey=long?'targetL':'targetH',target=values[targetKey];
  if(!target||!Number.isFinite(Number(target))||Number(target)<=0){$('results').innerHTML=html+`<div class="status warn">請填入停利基準的進場前${long?'最低':'最高'}點，再計算停利。</div>`;return}
  if((values.targetH&&(!Number.isFinite(Number(values.targetH))||Number(values.targetH)<=0))||(values.targetL&&(!Number.isFinite(Number(values.targetL))||Number(values.targetL)<=0))||(values.targetH&&values.targetL&&Number(values.targetH)<Number(values.targetL))){$('results').innerHTML=html+'<div class="status error">請核對停利基準高低價。</div>';return}
  const t=calculate({...v,p,targetH:values.targetH||v.shadowH,targetL:values.targetL||v.shadowL},side,params);
  const space=n=>n>0?'距進場 ＋'+fmt(n)+' 點':n===0?'與進場同價':'已越過此目標 '+fmt(-n)+' 點';
  html+=row('第一停利',t.tp1,'target',space(t.space1))+row('第二停利',t.tp2,'target',space(t.space2));
  if(t.space1<=0)html+='<div class="status warn">進場價已達或越過第一停利線，請核對進場價與停利基準。</div>';
  $('results').innerHTML=html;
}
allIds.forEach(id=>$(id).addEventListener('input',render));
['candles','quick'].forEach(id=>$(id).onclick=()=>{mode=id;render()});
['long','short'].forEach(id=>$(id).onclick=()=>{side=id;render()});
$('copyExtremes').onclick=()=>{const v=mode==='candles'?deriveCandles([0,1,2].map(i=>Object.fromEntries(['o','h','l','c'].map(k=>[k,$(`k${i}${k}`).value.trim()])))):Object.fromEntries(quickIds.map(id=>[id,$(id).value.trim()]));if(!v.error&&!calculate({...v,p:1},side,params).error){$('targetH').value=v.shadowH;$('targetL').value=v.shadowL;render()}};
$('example').onclick=()=>{const cs=[[45400,45579,45380,45494],[45494,45520,45356,45369],[45369,45480,45360,45430]];cs.flat().forEach((n,i)=>$(candleIds[i]).value=n);[45579,45356,45494,45369].forEach((n,i)=>$(quickIds[i]).value=n);$('p').value=45494;$('targetH').value=45579;$('targetL').value=45356;render()};
$('clear').onclick=()=>{allIds.forEach(id=>$(id).value='');render()};
try{const saved=JSON.parse(localStorage.getItem('f1-v2')||'null');if(saved){allIds.forEach(id=>$(id).value=saved.values?.[id]??'');mode=saved.mode==='quick'?'quick':'candles';side=saved.side==='short'?'short':'long'}else{const old=JSON.parse(localStorage.getItem('f1-values')||'{}');[...quickIds,'p'].forEach(id=>$(id).value=old[id]??'');side=localStorage.getItem('f1-side')==='short'?'short':'long'}}catch{}render();
