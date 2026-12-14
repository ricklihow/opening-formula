/* XQ iPhone full-screen portrait template. Images never leave this browser. */
const XQImport = (() => {
  const times = ['08:45','08:50','08:55'];
  const regions = {
    o:[.069,.288,.105,.018], h:[.229,.288,.105,.018],
    l:[.387,.288,.105,.018], c:[.546,.288,.105,.018],
    stamp:[220/1179,1581/2556,390/1179,48/2556]
  };
  function stamp(text) {
    const clean=text.replace(/\s/g,'');
    const m=clean.match(/^(20\d{2})\/(\d{1,2})\/(\d{1,2})(0?8)[:.](45|50|55)$/);
    if(!m)return {date:'',time:''};
    const date=`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
    const d=new Date(date+'T00:00:00Z');
    if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)return {date:'',time:''};
    return {date,time:'08:'+m[5]};
  }
  function validate(rows) {
    if(rows.length!==3)return '請選取三張截圖。';
    if(rows.some(r=>!/^20\d{2}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(+new Date(r.date+'T00:00:00Z'))||new Date(r.date+'T00:00:00Z').toISOString().slice(0,10)!==r.date))return '請核對每張截圖的交易日期。';
    if(new Set(rows.map(r=>r.date)).size!==1)return '三張截圖必須是同一交易日。';
    if(times.some(t=>rows.filter(r=>r.time===t).length!==1))return '需要各一張 08:45、08:50、08:55，請修正漏讀或重複的時間。';
    for(const r of rows){
      if(['o','h','l','c'].some(k=>!/^\d{4,6}$/.test(String(r[k]))||Number(r[k])<=0))return `${r.time}：請核對開高低收，需為 4～6 位正整數。`;
      const [o,h,l,c]=['o','h','l','c'].map(k=>Number(r[k]));
      if(h<l||h<Math.max(o,c)||l>Math.min(o,c))return `${r.time}：高低價未涵蓋開盤或收盤價，請比對原圖。`;
    }
    return '';
  }
  // Max RGB preserves both red and green quotes; invert into dark text on white.
  function crop(img,key) {
    const [x,y,w,h]=regions[key],canvas=document.createElement('canvas');
    const sx=Math.round(x*img.naturalWidth),sy=Math.round(y*img.naturalHeight),sw=Math.round(w*img.naturalWidth),sh=Math.round(h*img.naturalHeight);
    canvas.width=Math.round(w*img.naturalWidth*3)+40;canvas.height=Math.round(h*img.naturalHeight*3)+40;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,sx,sy,sw,sh,20,20,canvas.width-40,canvas.height-40);
    const pixels=ctx.getImageData(20,20,canvas.width-40,canvas.height-40);
    for(let i=0;i<pixels.data.length;i+=4){
      const max=Math.max(pixels.data[i],pixels.data[i+1],pixels.data[i+2]);
      const v=key==='stamp'?(max>95?255:0):255-max;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;
    }
    ctx.putImageData(pixels,20,20);return canvas;
  }
  return {times,regions,stamp,validate,crop};
})();

(() => {
  const el=id=>document.getElementById(id),keys=['o','h','l','c'];
  let rows=[],urls=[],busy=false,worker=null;
  const message=text=>el('ocrStatus').textContent=text;
  function discard(){urls.forEach(URL.revokeObjectURL);urls=[];rows=[];el('ocrRows').replaceChildren();el('ocrReview').hidden=true;el('ocrConfirm').checked=false;el('ocrError').textContent=''}
  function readRows(){return rows.map((r,i)=>({...r,date:el(`ocr-date-${i}`).value,time:el(`ocr-time-${i}`).value,...Object.fromEntries(keys.map(k=>[k,el(`ocr-${i}-${k}`).value.trim()]))}))}
  function review(){
    rows.sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
    el('ocrRows').replaceChildren();
    rows.forEach((r,i)=>{
      const card=document.createElement('div');card.className='candle';
      const title=document.createElement('h3');title.textContent=`截圖 ${i+1} · ${r.name}`;card.append(title);
      const img=document.createElement('img');img.src=r.url;img.alt='原始截圖，請放大核對開高低收與選取時間';img.className='ocr-thumb';
      const link=document.createElement('a');link.href=r.url;link.target='_blank';link.rel='noopener';link.append(img);card.append(link);
      const meta=document.createElement('div');meta.className='inputs';
      const dateLabel=document.createElement('label');dateLabel.textContent='交易日期';const date=document.createElement('input');date.type='date';date.id=`ocr-date-${i}`;date.value=r.date;dateLabel.append(date);meta.append(dateLabel);
      const timeLabel=document.createElement('label');timeLabel.textContent='K棒起始時間';const time=document.createElement('select');time.id=`ocr-time-${i}`;
      [['','請核對時間'],...XQImport.times.map(t=>[t,t])].forEach(([value,label])=>{const option=document.createElement('option');option.value=value;option.textContent=label;time.append(option)});time.value=r.time;timeLabel.append(time);meta.append(timeLabel);card.append(meta);
      const fields=document.createElement('div');fields.className='ohlc';
      keys.forEach((k,j)=>{const label=document.createElement('label');label.textContent=['開','高','低','收'][j];const input=document.createElement('input');input.id=`ocr-${i}-${k}`;input.inputMode='numeric';input.autocomplete='off';input.value=r[k];input.setAttribute('aria-label',`截圖 ${i+1} ${label.textContent}`);label.append(input);fields.append(label)});card.append(fields);
      const note=document.createElement('p');note.className='note';note.textContent=r.note||'請比對原圖，辨識成功也可能有誤字。';card.append(note);el('ocrRows').append(card);
    });
    el('ocrReview').hidden=false;
  }
  el('ocrRows').addEventListener('input',()=>{el('ocrConfirm').checked=false;el('ocrError').textContent='修改後請重新勾選核對確認。'});
  el('ocrRows').addEventListener('change',()=>{el('ocrConfirm').checked=false});
  el('ocrFiles').addEventListener('change',()=>{if(!busy){discard();message('已選取新圖片，請按開始辨識。')}});
  function loadEngine(){
    if(window.Tesseract)return Promise.resolve();
    return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';script.onload=resolve;script.onerror=()=>{script.remove();reject(new Error('辨識引擎下載失敗，請檢查網路後重試。'))};document.head.append(script)});
  }
  el('ocrStart').onclick=async()=>{
    if(busy)return;
    const files=Array.from(el('ocrFiles').files||[]);
    if(files.length!==3){message('請一次選取三張截圖。');return}
    if(files.some(f=>!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>20*1024*1024)){message('請使用 PNG、JPEG 或 WebP 截圖，每張不超過 20 MB。');return}
    busy=true;el('ocrStart').disabled=true;el('ocrFiles').disabled=true;discard();
    try{
      message('正在載入辨識引擎，首次需要下載，請保持此頁開啟…');
      await loadEngine();
      worker=await Tesseract.createWorker('eng',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',langPath:'https://tessdata.projectnaptha.com/4.0.0',logger:m=>{if(m.status==='loading language traineddata')message(`下載辨識資料 ${Math.round(m.progress*100)}%…`)}});
      await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789/:.',user_defined_dpi:'300'});
      for(let i=0;i<files.length;i++){
        const f=files[i],url=URL.createObjectURL(f);urls.push(url);
        const r={name:f.name,url,date:'',time:'',o:'',h:'',l:'',c:'',note:''};rows.push(r);
        try{
          const img=new Image();img.src=url;await img.decode();
          if(img.naturalWidth<700||Math.abs(img.naturalHeight/img.naturalWidth-2556/1179)>.07){r.note='尺寸或比例與支援的 XQ 完整直式截圖不同，請手動填妥日期、時間及開高低收。';continue}
          for(const key of [...keys,'stamp']){
            message(`辨識第 ${i+1}/3 張：${key==='stamp'?'日期與時間':['開','高','低','收'][keys.indexOf(key)]}…`);
            const {data}=await worker.recognize(XQImport.crop(img,key));
            if(key==='stamp'){Object.assign(r,XQImport.stamp(data.text))}else{const t=data.text.trim();r[key]=/^\d{4,6}$/.test(t)?t:''}
          }
          if(!r.time||keys.some(k=>!r[k]))r.note='部分內容未能辨識，請對照原圖補齊；不會以猜測數字帶入。';
        }catch{r.note='這張圖片無法完整辨識，請對照原圖手動補齊。'}
      }
      review();message('辨識完成，已依讀到的時間排序。請核對日期、時間與全部 12 個數字，再確認帶入。');
    }catch(e){message(e.message||'辨識失敗，請檢查網路後重試；也可以使用原本的手動輸入。')}
    finally{if(worker){try{await worker.terminate()}catch{}worker=null}busy=false;el('ocrStart').disabled=false;el('ocrFiles').disabled=false}
  };
  el('ocrImport').onclick=()=>{
    const next=readRows(),error=XQImport.validate(next);
    if(error){el('ocrError').textContent=error;return}
    if(!el('ocrConfirm').checked){el('ocrError').textContent='請先比對原圖，勾選已核對日期、時間與全部 12 個數字。';return}
    next.sort((a,b)=>a.time.localeCompare(b.time));
    next.forEach((r,i)=>keys.forEach(k=>document.getElementById(`k${i}${k}`).value=r[k]));
    document.getElementById('candles').click();
    message(`已帶入 ${next[0].date} 的 08:45、08:50、08:55 開高低收。進場價與停利基準請另行核對。`);
    discard();document.getElementById('candleFields').scrollIntoView({behavior:'smooth',block:'start'});
  };
  el('ocrCancel').onclick=()=>{discard();message('已取消本次辨識結果，原本價位未變更。')};
})();
