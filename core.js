// 진료 상태 계산. 날짜는 한국 시각을 UTC 칸에 담은 Date 로 다룬다.
const HOL={"2026-12-25":"성탄절","2027-01-01":"새해 첫날","2027-02-06":"설 연휴","2027-02-07":"설날","2027-02-08":"설 연휴","2027-02-09":"설 대체공휴일","2027-03-01":"삼일절","2027-05-01":"노동절","2027-05-03":"노동절 대체공휴일","2027-05-05":"어린이날","2027-05-13":"부처님오신날","2027-06-06":"현충일","2027-07-17":"제헌절","2027-07-19":"제헌절 대체공휴일","2027-08-15":"광복절","2027-08-16":"광복절 대체공휴일","2027-09-14":"추석 연휴","2027-09-15":"추석","2027-09-16":"추석 연휴","2027-10-03":"개천절","2027-10-04":"개천절 대체공휴일","2027-10-09":"한글날","2027-10-11":"한글날 대체공휴일","2027-12-25":"성탄절","2027-12-27":"성탄절 대체공휴일"};
const DAY=864e5;
const holiday=d=>HOL[d.toISOString().slice(0,10)];
// 하루 일정: {h:[시작,끝]|null, unk:확인 필요, note}
function plan(r,d){
  const w=d.getUTCDay(),h=r.h[w],hol=holiday(d),q=hol?r.hol:w===0?r.sun:null;
  if(q===null)return{h};
  const txt=typeof q==='string'?q:'';
  if(q===-1)return h&&!hol?{h:null,unk:1,note:'시간표와 휴진 안내가 서로 다름'}:{h:null};
  if(Array.isArray(q))return{h:q};
  if(!hol){ // 일요일
    if(txt)return{h:null,unk:1,note:txt};
    return{h:h||null};
  }
  if(txt)return{h:null,unk:1,note:txt};
  if(q===1&&h)return{h};
  if(q>1&&h&&q>h[0])return{h:[h[0],Math.min(h[1],q)]};
  return h?{h:null,unk:1,note:'공휴일 진료 안내 없음'}:{h:null};
}
function status(r,now){
  const m=now.getUTCHours()*60+now.getUTCMinutes(),w=now.getUTCDay(),p=plan(r,now),y=plan(r,new Date(+now-DAY));
  const o={s:'closed',p};
  if(y.h&&y.h[1]>1440&&m<y.h[1]-1440)return{...o,s:'open',until:y.h[1]-1440};
  const hol=holiday(now),l=hol||w===0?0:w===6?r.ls:r.lw;
  if(p.h&&m>=p.h[0]&&m<p.h[1]){
    if(l&&m>=l[0]&&m<l[1]&&l[1]<p.h[1])return{...o,s:'lunch',until:l[1],l};
    const reg=hol||w===0?0:w===6?r.rs:r.rw;
    return{...o,s:'open',until:p.h[1],l,reg:reg&&reg<p.h[1]&&reg>p.h[0]?reg:0};
  }
  if(p.unk)o.s='unk';
  for(let i=0;i<8;i++){const d=new Date(+now+i*DAY),q=plan(r,d);
    if(q.h&&(i||q.h[0]>m)){o.next={i,d,at:q.h[0]};break}}
  return{...o,l};
}
const parse=a=>({n:a[0],k:a[1],a:a[2],t:a[3],x:a[4],y:a[5],m:a[6],sp:a[7],h:a[8],lw:a[9],ls:a[10],rw:a[11],rs:a[12],sun:a[13],hol:a[14],er:a[15],et:a[16]});
const isER=(r,now)=>{const h=now.getUTCHours(),day=h>=9&&h<18;return !!(r.er&(day?1:2))};
if(typeof module!=='undefined')module.exports={plan,status,parse,isER,holiday};
