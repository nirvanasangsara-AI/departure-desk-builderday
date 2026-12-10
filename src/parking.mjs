import {parseParking,stableParking} from './parking-text.mjs';
const key='departure-parking-zone-v1';

export function initParking(){
  const el=id=>document.getElementById(id), note=value=>{el('parking-status').textContent=value;};
  const video=el('parking-preview'), input=el('parking-input'), start=el('parking-start'), stop=el('parking-stop');
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(new URLSearchParams(location.search).get('view')==='display'){el('parking-box').hidden=true;return;}
  let stream, worker, token=0, candidate=null, timer=null, pending=false;
  function paintSaved(){
    try {
      const stored=parseParking(localStorage.getItem(key));
      el('parking-saved').textContent=stored?'저장된 주차 위치: '+stored:'저장된 주차 위치 없음';
    } catch {el('parking-saved').textContent='이 브라우저에서는 위치 기억 기능을 사용할 수 없습니다.';}
  }
  function saveZone(zone){
    try{localStorage.setItem(key,zone);input.value=zone;paintSaved();return true;}
    catch{note('이 브라우저에 위치를 저장할 수 없습니다.');return false;}
  }
  function stopCapture(){
    token++;pending=false;
    if(timer)clearTimeout(timer);
    timer=null;
    if(stream)stream.getTracks().forEach(t=>t.stop());
    stream=null;video.srcObject=null;video.hidden=true;stop.hidden=true;start.disabled=false;
    if(worker){worker.terminate().catch(()=>{});worker=null;}
    canvas.width=0;canvas.height=0;candidate=null;
  }
  function schedule(t){timer=setTimeout(()=>scan(t),700);}
  async function scan(t){
    if(t!==token||!worker||!stream)return;
    if(document.hidden||video.readyState<2){schedule(t);return;}
    const w=video.videoWidth, h=video.videoHeight;
    if(w<16||h<16){schedule(t);return;}
    // Crop to the central framing guide; create a buffer only in this page's memory.
    const cropH=Math.round(h*.55), cropW=Math.round(w*.90), ratio=Math.min(1,960/cropW);
    canvas.width=Math.round(cropW*ratio);canvas.height=Math.round(cropH*ratio);
    try{
      ctx.drawImage(video,(w-cropW)/2,(h-cropH)/2,cropW,cropH,0,0,canvas.width,canvas.height);
      const {data}=await worker.recognize(canvas);
      if(t!==token)return;
      const parsed=data.confidence>=45?parseParking(data.text):null;
      const confirmed=stableParking(candidate,parsed);
      candidate=parsed;
      if(confirmed){
        input.value=confirmed;
        stopCapture();
        if(saveZone(confirmed))note(confirmed+', 여기에 주차했죠? 저장했어요. 틀리면 수정할 수 있습니다.');
        return;
      }
      note(parsed?'한 번 읽었습니다. 잠시 같은 표지판을 비춰주세요.':'층과 구역이 함께 보이도록 가까이 대주세요.');
      schedule(t);
    }catch{
      if(t!==token)return;
      stopCapture();note('카메라 읽기를 이어갈 수 없습니다. 주차 위치를 직접 입력할 수 있습니다.');
    }
  }
  start.addEventListener('click',async()=>{
    if(pending||stream)return;
    if(!navigator.mediaDevices?.getUserMedia||!ctx){note('이 브라우저에서는 카메라를 사용할 수 없습니다. 직접 입력하세요.');return;}
    const t=++token;pending=true;start.disabled=true;stop.hidden=false;
    note('카메라 권한을 확인하고 있습니다.');
    try{
      const acquired=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:960}}});
      if(t!==token){acquired.getTracks().forEach(track=>track.stop());return;}
      stream=acquired;video.srcObject=stream;video.hidden=false;
      await video.play();
      if(t!==token)return;
      note('읽기 도구를 불러오는 중입니다. 영상은 이 기기 밖으로 보내지 않습니다.');
      const {createWorker,PSM}=await import('tesseract.js');
      if(t!==token)return;
      const ocr=await createWorker('eng',1,{
        workerPath:'/parking-ocr/worker.min.js',
        corePath:'/parking-ocr/tesseract-core-lstm.wasm.js',
        langPath:'/parking-ocr',workerBlobURL:false,
      });
      if(t!==token){await ocr.terminate();return;}
      worker=ocr;
      await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT,tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 -'});
      if(t!==token)return;
      pending=false;
      note('층과 구역이 함께 보이도록 가까이 대주세요.');
      schedule(t);
    }catch{
      if(t!==token)return;
      stopCapture();note('카메라 또는 읽기 도구를 사용할 수 없습니다. 주차 위치를 직접 입력하세요.');
    }
  });
  stop.addEventListener('click',()=>{stopCapture();note('카메라를 껐습니다.');});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&(stream||pending)){stopCapture();note('화면을 벗어나 카메라를 껐습니다.');}
  });
  window.addEventListener('pagehide',stopCapture);
  el('parking-example').addEventListener('click',()=>{
    input.value='B2 D-12';note('가상 표지판 예시입니다. 실제 카메라로 읽은 결과가 아닙니다.');
  });
  el('parking-form').addEventListener('submit',e=>{
    e.preventDefault();
    const zone=parseParking(input.value);
    if(!zone){note('층과 구역을 같이 입력하세요. 예: B2 D-12');return;}
    if(saveZone(zone))note('주차 위치만 이 브라우저에 저장했습니다.');
  });
  paintSaved();
}
