// 화면: 위치, 검색, 지도 핀, 목록. 진료 상태 계산은 core.js
{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const KIND=['상급종합병원','종합병원','병원','의원','치과병원','치과의원','한방병원','한의원','요양병원','정신병원','보건소','보건지소','보건진료소','보건의료원','조산원','약국'];
const MED=["내과","피부과","소아청소년과","이비인후과","정형외과","가정의학과","외과","마취통증의학과","비뇨의학과","신경외과","재활의학과","신경과","성형외과","안과","산부인과","정신건강의학과","심장혈관흉부외과","응급의학과","직업환경의학과"];
const CH=['전체','내과','소아청소년과','이비인후과','정형외과','피부과','안과','산부인과','치과','한의원'],REST=MED.filter(m=>!CH.includes(m)&&m!=='응급의학과');
const WD='일월화수목금토',N0={open:10,er:4,next:6,unk:6,duty:10};
const PIN={open:['#1546d8','병'],er:['#d3122e','응'],ph:['#0a7a45','약'],unk:['#6b7288','?']};
let H=[],A=[],P=[],n={...N0},sel=-1,hits=[],map,layer,me,pins=new Map(),shown=new Map(),refit=true;
const S={place:{n:'서울 중구 명동',x:126.984,y:37.5625},kind:'h',dep:'전체',sp:false,at:null,first:true};
try{const v=JSON.parse(localStorage.getItem('openhosp')||'{}');
  if(v.place&&isFinite(v.place.x)&&isFinite(v.place.y)){S.place=v.place;S.first=false}
  if([...CH,...REST].includes(v.dep))S.dep=v.dep;S.sp=!!v.sp;if(v.kind==='p')S.kind='p'}catch{}
// 내 위치 좌표는 저장하지 않는다
const save=()=>{try{localStorage.setItem('openhosp',JSON.stringify({place:S.first||S.place.gps?undefined:S.place,dep:S.dep,sp:S.sp,kind:S.kind}))}catch{}};
const kst=()=>new Date(Date.now()+324e5),NOW=()=>S.at||kst();
const p2=x=>String(x).padStart(2,'0'),hm=m=>m===1440?'자정':m>1440?`다음 날 ${p2((m-1440)/60|0)}:${p2(m%60)}`:`${p2(m/60|0)}:${p2(m%60)}`;
const away=(o,q)=>Math.hypot((o.y-q.y)*111.2,(o.x-q.x)*111.2*Math.cos(q.y*Math.PI/180));
const km=d=>d<1?Math.max(50,Math.round(d*20)*50)+'m':d.toFixed(1)+'km';
const say=t=>{$('msg').textContent=t||'';$('msg').hidden=!t};

function fit(r){const d=S.dep;
  if(d==='치과')return r.k===4||r.k===5;if(d==='한의원')return r.k===6||r.k===7;
  if(d==='전체')return r.k<4||(r.k>=10&&r.k<=13);
  if(r.k===8)return false;return !!((S.sp?r.sp:r.m)&1<<MED.indexOf(d))}
function bar(r,now,er){const m=now.getUTCHours()*60+now.getUTCMinutes(),s=r.s,h=s.p.h,g=[];
  if(er)g.push((r.er&3)===3?[0,1440]:r.er===1?[540,1080]:[1080,1440]);
  else if(h){const l=s.l;if(l&&l[0]>h[0]&&l[1]<h[1])g.push([h[0],l[0]],[l[1],h[1]]);else g.push(h)}
  if(er&&r.er===2)g.push([0,540]);
  return `<div class="tl" aria-hidden="true">${g.map(([a,b])=>`<i style="left:${a/14.4}%;width:${(Math.min(b,1440)-a)/14.4}%"></i>`).join('')}<b style="left:${m/14.4}%"></b></div><div class="ax" aria-hidden="true"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>`}
function line(r,now,t){const s=r.s,h=s.p.h,m=now.getUTCHours()*60+now.getUTCMinutes(),w=r.k===15?'영업':'진료';
  if(t==='er')return r.er&4?['응급실 있음','운영 여부는 전화로 확인']:[r.er===3?'응급실 24시간 운영':'응급실 운영 중',KIND[r.k]];
  if(r.nh)return[r.k===15?'영업시간 정보 없음':'외래 진료시간 정보 없음','전화로 확인해 주세요'];
  if(s.s==='open'){if(h&&h[0]===0&&h[1]===1440)return[`24시간 ${w}로 신고`.replace('영업로','영업으로'),'전화 확인 권장'];
    const left=s.until-m;return[`${hm(s.until)}까지 ${w}`,left<=60?`마감 ${left}분 전`:t==='duty'?'전화 확인 권장':s.reg?`접수 마감 ${hm(s.reg)}`:'']}
  if(s.s==='lunch')return[`점심시간, ${hm(s.until)}부터 다시 진료`,''];
  if(s.s==='unk')return['진료 여부 확인 필요','병원 안내: '+s.p.note];
  if(s.next){const x=s.next;return[`${x.i===0?'오늘':x.i===1?'내일':WD[x.d.getUTCDay()]+'요일'} ${hm(x.at)}에 ${w} 시작`,'']}
  return['시간 정보 없음','']}
const naver=r=>'https://map.naver.com/p/search/'+encodeURIComponent(r.a.split(' ')[0]+' '+r.n);
function links(r,t){const p=t==='er'&&r.et||r.t;return `<a href="${esc(naver(r))}" target="_blank" rel="noopener">네이버 지도에서 확인</a>${p?`<a href="tel:${esc(p.replace(/[^\d]/g,''))}">전화 ${esc(p)}</a>`:''}`}
function card(r,now,t){const [a,b]=line(r,now,t),er=t==='er';
  const sp=r.k!==15&&MED.includes(S.dep)&&(r.sp&1<<MED.indexOf(S.dep))?`, ${S.dep} 전문의 있음`:'';
  return `<li class="${er?'er':r.k===15?'ph':''}"><div><h3>${esc(r.n)}<small>${km(r.d)}</small></h3>${r.k===15?'':`<p>${esc(KIND[r.k]+sp)}</p>`}<p>${esc(r.a)}</p>
  <div class="go">${map?`<button data-pin="${r.id}" data-t="${t}">지도에서 보기</button>`:''}${links(r,t)}</div></div>
  <div><span class="st">${esc(a)}${b?`<small>${esc(b)}</small>`:''}</span>${(er?r.er&4:r.nh)?'':bar(r,now,er)}</div></li>`}
function sect(id,t,p,a,now,none,ty=id){return `<section id="s-${id}"><h2>${t}</h2>${p?`<p>${p}</p>`:''}${a.length?`<ul class="l">${a.slice(0,n[id]).map(r=>card(r,now,ty)).join('')}</ul>${a.length>n[id]?`<button class="more" data-more="${id}">${Math.min(10,a.length-n[id])}곳 더 보기</button>`:''}`:`<p class="none">${none}</p>`}</section>`}

/* 지도 */
function pinIcon(t){const [c,x]=PIN[t];return L.divIcon({className:'',iconSize:[30,40],iconAnchor:[15,39],popupAnchor:[0,-36],html:`<svg class="pin" width="30" height="40" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 39C12 31 2 25 2 14.5a13 13 0 0 1 26 0C28 25 18 31 15 39z" fill="${c}" stroke="#fff" stroke-width="2"/><text x="15" y="19.5">${x}</text></svg>`})}
function initMap(){if(!window.L){$('mapbox').hidden=true;return}
  map=L.map('map',{zoomControl:true}).setView([S.place.y,S.place.x],15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  layer=L.layerGroup().addTo(map);me=L.marker([S.place.y,S.place.x],{icon:L.divIcon({className:'',iconSize:[20,20],html:'<div class="me"></div>'}),interactive:false,keyboard:false,zIndexOffset:-500}).addTo(map);
  map.on('dragend',()=>{const c=map.getCenter();$('again').hidden=away({x:c.lng,y:c.lat},S.place)<.3})}
function popup(r,t){const now=NOW(),[a,b]=line(r,now,t);return `<b>${esc(r.n)}</b><p>${esc(a)}${b?`, ${esc(b)}`:''}</p><p>${esc(r.a)}</p>${links(r,t)}`}
function drawPins(list){if(!map)return;const want=new Map();for(const [r,t] of list)want.set(t+r.id,[r,t]);
  for(const [k,m] of pins)if(!want.has(k)){layer.removeLayer(m);pins.delete(k)}
  for(const [k,[r,t]] of want)if(!pins.has(k)){const i=t==='er'?'er':t==='unk'?'unk':r.k===15?'ph':'open';
    const m=L.marker([r.y,r.x],{icon:pinIcon(i),title:r.n,alt:r.n,zIndexOffset:i==='er'?800:i==='unk'?-200:0}).bindPopup(()=>popup(r,t),{maxWidth:280,autoPanPadding:[20,20]}).addTo(layer);pins.set(k,m)}
  me.setLatLng([S.place.y,S.place.x]);
  if(refit){refit=false;$('again').hidden=true;map.closePopup();const c=list.map(x=>x[0]).sort((a,b)=>a.d-b.d).slice(0,8).map(r=>[r.y,r.x]);
    map.fitBounds([[S.place.y,S.place.x],...c],{padding:[36,44],maxZoom:16,animate:false})}}
function focusPin(id,t){const r=shown.get(id);if(!r||!map)return;let m=pins.get(t+id);
  if(!m){drawPins([...cur,[r,t]]);m=pins.get(t+id)}
  $('mapbox').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});map.setView([r.y,r.x],Math.max(16,map.getZoom()),{animate:false});m.openPopup()}
let cur=[];
const key=a=>$('key').innerHTML=a.map(([t,x])=>`<span><i style="background:${PIN[t][0]}"></i>${x}</span>`).join('');

function draw(){const src=S.kind==='p'?A:H;if(!src.length)return;const now=NOW(),hol=holiday(now),w=now.getUTCDay(),ph=S.kind==='p';
  const near=[];for(const r of src){if(Math.abs(r.y-S.place.y)>.6)continue;r.d=away(r,S.place);if(r.d<60)near.push(r)}near.sort((a,b)=>a.d-b.d);
  const f=near.filter(r=>r.d<30&&(ph||fit(r)));for(const r of f)r.s=status(r,now);
  // 병원의 24시간 신고는 외래가 아닌 경우가 많아 확인된 진료로 세지 않는다
  const all=r=>r.s.p.h&&r.s.p.h[0]===0&&r.s.p.h[1]===1440;
  const open=f.filter(r=>r.s.s==='open'),sure=ph?open:open.filter(r=>!all(r)),c3=sure.filter(r=>r.d<=3).length;
  const next=f.filter(r=>(r.s.s==='closed'&&r.s.next||r.s.s==='lunch'&&r.d<3)&&(r.d<10||!open.length)).slice(0,60).sort((a,b)=>nx(a)-nx(b)||a.d-b.d);
  function nx(r){return r.s.s==='lunch'?r.s.until:r.s.next.i*1440+r.s.next.at}
  let html,list,big,none3='';const O2=open.slice(0,120);
  if(ph){let nh=f.filter(r=>r.nh&&r.d<10);if(open.length&&!nh.some(r=>r.d<=3))nh=[];const n3=nh.filter(r=>r.d<=3).length,off=hol||w===0,ty=off?'duty':'open';
    const regional=!open.length&&nh.length>next.length;
    big=c3?`3km 안에 약국 ${c3}곳 영업${off?' 신고':' 중'}`:open.length?`가장 가까운 약국 ${km(open[0].d)}`:regional?`3km 안에 약국 ${n3}곳`:'문 연 약국을 찾지 못했습니다';
    if(regional)none3=', 영업시간은 전화로 확인';
    const area=S.place.n.replace(/^내 위치\(|부근\)$|^지도에서 고른 곳\(/g,'').trim();
    const hp=`<a href="https://www.pharm114.or.kr" target="_blank" rel="noopener">휴일지킴이약국</a>`,nv=`<a href="${esc('https://map.naver.com/p/search/'+encodeURIComponent(area+' 약국'))}" target="_blank" rel="noopener">네이버 지도에서 주변 약국 보기</a>`;
    const Os=open.length||!regional?sect(off?'duty':'open',S.at?'그 시각에 문 여는 약국':off?'오늘 영업으로 신고한 약국':'문 연 약국',off?`당번 날에만 여는 약국이 섞여 있을 수 있습니다. 가기 전에 전화하거나 ${hp}에서 확인하세요.`:'',open,now,`30km 안에 영업시간이 확인되는 문 연 약국이 없습니다. ${hp}이나 119에서 확인해 주세요.`,ty):'';
    const Us=nh.length?sect('unk','영업시간을 모르는 약국',`서울 밖 약국은 공개된 영업시간 자료가 없어 위치와 전화번호만 보여 드립니다. ${nv}`,nh,now,''):'';
    html=Os+Us+(next.length?sect('next','다음에 문 여는 약국','가까운 곳 중 빨리 여는 순서입니다.',next,now,''):'');
    list=[...O2.map(r=>[r,ty]),...nh.slice(0,open.length?40:120).map(r=>[r,'unk'])];
    key([...(open.length?[['ph',off?'영업 신고':'문 연 약국']]:[]),...(nh.length?[['unk','영업시간 모름']]:[])]);
  }else{const unk=f.filter(r=>(r.s.s==='unk'||r.nh)&&r.d<5),er=near.filter(r=>isER(r,now)),what=S.dep==='전체'?'병의원':S.dep;
    big=c3?`3km 안에 ${what} ${c3}곳 진료 중`:er.length&&(!sure.length||er[0].d<sure[0].d)?`가장 가까운 응급실 ${km(er[0].d)}`:open.length?`가장 가까운 ${what} ${km(open[0].d)}`:'문 연 곳을 찾지 못했습니다';
    if(!c3)none3=`, 3km 안에 진료가 확인된 ${what} 없음`;
    const O=sect('open',open.length&&!sure.length?'24시간 진료로 신고한 곳':S.at?'그 시각에 진료하는 곳':'진료 중인 곳','',open,now,`${esc(S.place.n)}에서 30km 안에 진료시간이 확인되는 곳이 없습니다. 급하면 응급실이나 119를, 기다릴 수 있으면 다음에 여는 곳을 확인해 주세요.`);
    const E=sect('er','가까운 응급실','병상 상황에 따라 받지 못할 수 있으니 가기 전에 전화하세요. 생명이 위급하면 바로 119에 신고하세요.',er,now,'60km 안에 응급실 정보가 없습니다. 급하면 바로 119에 전화하세요.');
    const N=!next.length&&open.length?'':sect('next','다음에 문 여는 곳','가까운 곳 중 빨리 여는 순서입니다.',next,now,'가까운 곳의 다음 진료시간을 찾지 못했습니다.');
    const U=unk.length?sect('unk','전화로 확인할 곳','오늘 진료하는지 신고 자료만으로는 알 수 없는 곳입니다.',unk,now,''):'';
    html=c3?O+U+E+N:E+O+N+U;
    list=[...O2.map(r=>[r,'open']),...er.slice(0,20).map(r=>[r,'er']),...unk.slice(0,40).map(r=>[r,'unk'])];
    key([['open','진료 중'],['er','응급실'],...(unk.length?[['unk','확인 필요']]:[])]);
  }
  shown=new Map(near.map(r=>[r.id,r]));
  $('big').textContent=big;
  $('sum').textContent=`${S.place.n} 기준, ${now.getUTCMonth()+1}월 ${now.getUTCDate()}일 ${WD[w]}요일 ${p2(now.getUTCHours())}:${p2(now.getUTCMinutes())}${hol?`, 공휴일(${hol})`:''}${none3}${S.first?'. 내 위치를 누르거나 동네를 검색해 주세요':''}`;
  $('out').innerHTML=html;cur=list;drawPins(list);
}
function dep(){const o=REST.includes(S.dep);$('dep').innerHTML=CH.map(c=>`<button data-d="${c}" aria-pressed="${c===S.dep}">${c}</button>`).join('')+`<select id="rest" class="${o?'on':''}" aria-label="다른 진료과"><option value="">다른 과</option>${REST.map(r=>`<option${r===S.dep?' selected':''}>${r}</option>`).join('')}</select>`;
  $('depbar').hidden=S.kind==='p';$('k-h').setAttribute('aria-pressed',S.kind==='h');$('k-p').setAttribute('aria-pressed',S.kind==='p');
  const c=$('dep'),b=c.querySelector('[aria-pressed=true]')||$('rest');c.scrollLeft=b.offsetLeft-c.offsetLeft-60;$('spw').hidden=!MED.includes(S.dep);$('sp').checked=S.sp}
const change=()=>{n={...N0};refit=true;save();draw()},setDep=d=>{S.dep=d;dep();change()},setKind=k=>{S.kind=k;dep();if(k==='p'&&!A.length)$('big').textContent='약국 정보를 불러오는 중';change()};
$('k-h').onclick=()=>setKind('h');$('k-p').onclick=()=>setKind('p');
$('dep').onclick=e=>{const b=e.target.closest('[data-d]');if(b){setDep(b.dataset.d);$('dep').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}};
$('dep').onchange=e=>setDep(e.target.value||'전체');$('sp').onchange=e=>{S.sp=e.target.checked;change()};
$('out').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.more){n[b.dataset.more]+=10;draw()}else if(b.dataset.pin)focusPin(b.dataset.pin,b.dataset.t)};
$('now').onclick=()=>{S.at=null;when()};
$('other').onclick=()=>{if(!S.at){const d=new Date(+kst()+864e5);d.setUTCHours(9,30,0,0);S.at=d}when();$('at').focus()};
$('at').onchange=e=>{const t=Date.parse(e.target.value+'Z');if(isFinite(t)){S.at=new Date(t);when()}};
function when(){const o=!!S.at;$('now').setAttribute('aria-pressed',!o);$('other').setAttribute('aria-pressed',o);$('at').hidden=!o;if(o)$('at').value=S.at.toISOString().slice(0,16);change()}

/* 위치 */
let moved=0;
function nearName(o){let b,d=1e9;for(const p of P){if(!p.dong)continue;const v=away(p,o);if(v<d){d=v;b=p}}return d<15?b.l:''}
function goTo(p){moved++;S.place=p;S.first=false;say('');change()}
function locate(auto){if(!navigator.geolocation){if(!auto)say('이 브라우저는 위치 찾기를 지원하지 않습니다. 동네 이름으로 검색해 주세요.');return}
  const at=moved;$('gps').setAttribute('aria-busy',true);$('gps').textContent='찾는 중';const end=()=>{$('gps').setAttribute('aria-busy',false);$('gps').textContent='내 위치'};
  navigator.geolocation.getCurrentPosition(g=>{end();if(auto&&at!==moved)return;const o={x:g.coords.longitude,y:g.coords.latitude};
    if(!(o.x>124&&o.x<132&&o.y>33&&o.y<39)){say('현재 위치가 한국 밖으로 나옵니다. 동네 이름으로 검색해 주세요.');return}
    const d=nearName(o);goTo({...o,gps:1,n:d?`내 위치(${d} 부근)`:'내 위치'});if(g.coords.accuracy>1500)say('위치가 정확하지 않을 수 있습니다. 다르면 동네 이름으로 검색해 주세요.')},
  e=>{end();if(auto&&at!==moved)return;say(e.code===1?'위치 권한이 꺼져 있습니다. 브라우저 주소창의 자물쇠 표시에서 위치를 허용하거나 동네 이름으로 검색해 주세요.':'지금은 위치를 찾지 못했습니다. 다시 누르거나 동네 이름으로 검색해 주세요.')},{enableHighAccuracy:true,timeout:12000,maximumAge:60000})}
$('gps').onclick=()=>locate(false);
$('again').onclick=()=>{const c=map.getCenter(),o={x:c.lng,y:c.lat},d=nearName(o);goTo({...o,n:d?`지도에서 고른 곳(${d} 부근)`:'지도에서 고른 곳'})};

/* 검색 */
function find(){const v=$('q').value.trim(),k=v.split(/\s+/);sel=-1;if(!v||!P.length){hide();return}const last=k[k.length-1];
  hits=P.filter(p=>k.every(t=>p.n.includes(t))).sort((a,b)=>(b.l.startsWith(last)-a.l.startsWith(last))||b.c-a.c).slice(0,7).map(p=>({n:p.n,x:p.x,y:p.y,t:'동네'}));
  if(v.length>1)for(const s of [H,A])hits.push(...s.filter(r=>r.n.replace(/\s/g,'').includes(v.replace(/\s/g,''))).sort((a,b)=>a.k-b.k||away(a,S.place)-away(b,S.place)).slice(0,6).map(r=>({n:r.n,x:r.x,y:r.y,t:r.a.split(' ').slice(0,2).join(' ')})));
  $('hits').innerHTML=hits.length?hits.map((h,i)=>`<li role="option" aria-selected="false"><button data-i="${i}" tabindex="-1"><span>${esc(h.n)}</span><small>${esc(h.t)}</small></button></li>`).join(''):'<li><p>찾는 곳이 없습니다. 동 이름이나 구 이름으로 검색해 보세요.</p></li>';
  $('hits').hidden=false;$('q').setAttribute('aria-expanded',true)}
const hide=()=>{$('hits').hidden=true;$('q').setAttribute('aria-expanded',false)};
function pick(i){const h=hits[i];if(!h)return;$('q').value='';hide();goTo({n:h.n,x:h.x,y:h.y})}
$('q').oninput=find;$('q').onfocus=find;
$('q').onkeydown=e=>{const L=$('hits').children;if(e.key==='Escape')hide();else if(e.key==='Enter'){e.preventDefault();pick(Math.max(0,sel))}else if(/^Arrow(Up|Down)$/.test(e.key)&&hits.length){e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;[...L].forEach((l,i)=>l.setAttribute('aria-selected',i===sel));L[sel].scrollIntoView({block:'nearest'})}};
$('hits').onclick=e=>{const b=e.target.closest('[data-i]');if(b)pick(+b.dataset.i)};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.find'))hide()});

dep();initMap();
const get=async f=>{const r=await fetch('data/'+f);if(!r.ok)throw Error(f+' '+r.status);return r.json()};
const load=(f,p)=>get(f).then(a=>a.map((x,i)=>{const r=parse(x);r.id=p+i;r.nh=!r.h.some(Boolean);return r}));
const fail=e=>{console.error(e);$('big').textContent='정보를 불러오지 못했습니다';$('sum').textContent='페이지를 새로고침해 주세요. 급하면 119에 전화하세요.'};
(async()=>{try{
  const ph=load('pharmacies.json','p');ph.catch(()=>{});
  P=(await get('places.json')).map(a=>({n:[a[0],a[1],a[2]].filter(Boolean).join(' '),l:a[2]||a[1]||a[0],dong:!!a[2],x:a[3],y:a[4],c:a[5]}));
  locate(true);
  if(S.kind==='h'){H=await load('hospitals.json','h');draw();A=await ph;if(S.kind==='p')draw()}else{A=await ph;draw();H=await load('hospitals.json','h');if(S.kind==='h')draw()}
  setInterval(()=>{if(!S.at&&!document.hidden)draw()},6e4);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!S.at)draw()});
}catch(e){fail(e)}})();
}
