function calculate(v, side='long') {
  const keys=['shadowH','shadowL','solidH','solidL','p'];
  if(keys.some(k=>v[k]===''||v[k]==null||!Number.isFinite(Number(v[k]))||Number(v[k])<=0)) return {error:'請填入五個有效的正數價位。'};
  const {shadowH:H,shadowL:L,solidH:BH,solidL:BL,p}=Object.fromEntries(keys.map(k=>[k,Number(v[k])]));
  if(H<L||BH<BL||BH>H||BL<L) return {error:'請核對高低價：最高需 ≥ 最低，實體區間需位於影線區間內。'};
  const shadow=H-L,solid=BH-BL,blocked=shadow>=150&&solid>=200;
  const useShadow=shadow<150, upper=useShadow?H:BH,lower=useShadow?L:BL;
  const long=side==='long',tp1=long?Number(v.targetL??L)+480:Number(v.targetH??H)-480,tp2=long?Number(v.targetL??L)+600:Number(v.targetH??H)-600;
  return {shadow,solid,blocked,useShadow,upper,lower,stop:p+(long?-120:120),protect:p+(long?100:-100),tp1,tp2,space1:long?tp1-p:p-tp1,space2:long?tp2-p:p-tp2};
}
function deriveCandles(candles) {
  const times=['08:45','08:50','08:55'];
  for(let i=0;i<3;i++){
    const c=candles[i];
    if(!c||['o','h','l','c'].some(k=>c[k]===''||c[k]==null||!Number.isFinite(Number(c[k]))||Number(c[k])<=0)) return {error:'請填妥三根K棒的開、高、低、收。'};
    const {o,h,l,c:close}=Object.fromEntries(Object.entries(c).map(([k,v])=>[k,Number(v)]));
    if(h<l||o>h||o<l||close>h||close<l)return {error:times[i]+' K棒有誤：開盤與收盤需位於最高／最低價內。'};
  }
  return {shadowH:Math.max(...candles.map(c=>Number(c.h))),shadowL:Math.min(...candles.map(c=>Number(c.l))),solidH:Math.max(...candles.flatMap(c=>[Number(c.o),Number(c.c)])),solidL:Math.min(...candles.flatMap(c=>[Number(c.o),Number(c.c)]))};
}
if(typeof module!=='undefined') {module.exports=calculate;module.exports.deriveCandles=deriveCandles;}
