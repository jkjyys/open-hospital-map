# 심평원 전국 병의원 및 약국 현황 zip + 서울시 약국 운영시간 csv -> hospitals.json, pharmacies.json, places.json
# 사용: python3 tools/build.py <심평원 zip> <출력 폴더> <서울 약국 csv>
import zipfile,csv,io,re,json,sys,statistics as st,collections as C
z=zipfile.ZipFile(sys.argv[1]); out=sys.argv[2]; L=z.infolist()
def rd(k):
    b=z.read(L[k])
    try: t=b.decode('utf-8-sig')
    except UnicodeDecodeError: t=b.decode('cp949','replace')
    return list(csv.DictReader(io.StringIO(t)))
hosp,phar,fac,det,dep=rd(0),rd(1),rd(2),rd(3),rd(4)
K='암호화요양기호'
KIND=['상급종합','종합병원','병원','의원','치과병원','치과의원','한방병원','한의원','요양병원','정신병원','보건소','보건지소','보건진료소','보건의료원','조산원']
AREA=dict(서울='02',부산='051',대구='053',인천='032',광주='062',대전='042',울산='052',세종='044',경기='031',강원='033',충북='043',충남='041',전북='063',전남='061',경북='054',경남='055',제주='064')
DAYS='일월화수목금토'
stat=C.Counter()
def xy(r):
    try: x,y=float(r['좌표(X)']),float(r['좌표(Y)'])
    except ValueError: return
    return (round(x,5),round(y,5)) if 124<x<132 and 33<y<39 else None
def region(r):
    sd=r['시도코드명'].strip(); sd='세종' if sd.startswith('세종') else sd
    t=r['주소'].split()
    if sd=='세종': g=''
    else:
        g=t[1] if len(t)>1 else ''
        if len(t)>2 and g.endswith('시') and re.fullmatch('[가-힣]+구',t[2]): g+=' '+t[2]
    return sd,g,r['읍면동'].strip()
def tel(s,sd):
    s=s.strip()
    return AREA.get(sd,'')+'-'+s if re.fullmatch(r'\d{3,4}-\d{4}',s) and not re.match(r'1[5-9]\d\d-',s) and sd in AREA else s
def hm(s):
    s=(s or '').strip()
    if not s.isdigit(): return
    n=int(s); h,m=divmod(n,100)
    if n<=24 and n>0: h,m=n,0      # 9 -> 09:00
    return h*60+m if h<=30 and m<60 else None
def span(a,b):
    a,b=hm(a),hm(b)
    if a is None or b is None: return
    if a==b: 
        stat['same' if a else 'zero']+=1; return
    if b<a:
        if b+720>a and b>=60: b+=720; stat['pm_fix']+=1   # 0630 -> 18:30
        else: b+=1440; stat['overnight']+=1
    if (0<a<300) or (a==0 and b!=1440): stat['odd_open']+=1; return
    if b-a<30: stat['too_short']+=1; return
    return [a,b]
T=re.compile(r'(\d{1,2})\s*(?:시|:|;|\.)\s*(\d{1,2})?\s*분?|(?<!\d)(\d{3,4})(?!\d)')
def times(s):
    r=[]
    for h,m,n in T.findall(s or ''):
        if n: h,m=n[:-2],n[-2:]
        r.append(int(h)*60+int(m or 0))
    return r
def lunch(s):
    t=times(s)
    if len(t)!=2: return
    a,b=[x+720 if x<600 else x for x in t]
    return [a,b] if 660<=a<=900 and 0<b-a<=150 else None
def lastreg(s):
    t=times(s)
    if len(t)!=2: return
    b=t[1]+720 if t[1]<t[0] else t[1]
    return b if b<=1440 and b>t[0] else None
def rest(s):
    # 0 정보없음, -1 휴진, 1 정상진료, N(>1) 해당 분부터 휴진, 문자열 그대로면 확인 필요
    s=(s or '').strip()
    if not s: return 0
    c=re.sub(r'[\s.,/()]','',s)
    if re.fullmatch(r'(매주|일요일|공휴일|법정공휴일|모든|및)*(전부|종일|전체|전일|정기|하루)*(휴진|휴무|휴원|휴무일|휴진일|휴진입니다|휴무입니다|진료없음|진료안함|휴뮤|휴진진|휴진합니다)',c) or c in('매주일요일','일요일','매주','전부','공휴일','모든공휴일'): return -1
    if re.fullmatch(r'(정상|정상적으로)?진료(함|합니다)?|휴진없음|연중무휴|무휴|없음',c): return 1 if c!='없음' else 0
    m=re.fullmatch(r'(오전|오후)?(\d{1,2})(시|:)(\d{2})?분?(?:(이후|부터)(?:휴진|휴무|진료종료|마감)?|(?:에)?(?:진료)?(?:종료|마감))',c)
    if m:
        h=int(m[2]); h+=12 if (m[1]=='오후' and h<12) or (not m[1] and h<8) else 0
        return h*60+int(m[4] or 0)
    c=s.replace(' ','')
    m=re.fullmatch(r'(?:오전)?(\d{1,2})(?:시|:)(\d{2})?분?[~-](?:오후)?(\d{1,2})(?:시|:)(\d{2})?분?(?:까지)?(?:진료)?',c)
    if m:
        a=int(m[1])*60+int(m[2] or 0); b=int(m[3])*60+int(m[4] or 0); b+=720 if b<=a else 0
        if 360<=a<b<=1440: return [a,b]
    m=re.fullmatch(r'(오전|오후)?(\d{1,2})(?:시|:)(\d{2})?분?까지(?:만)?(?:진료|근무)?(?:함|합니다)?',c)
    if m:
        h=int(m[2]); h+=12 if (m[1]=='오후' and h<12) or (not m[1] and h<8) else 0
        return h*60+int(m[3] or 0)
    return s[:60]
base={r[K]:r for r in hosp}
names=C.Counter(r['진료과목코드명'] for r in dep)
MED=[n for n,_ in names.most_common() if not re.search('치과|치주|구강|한방|침구|사상체질|영상치의|통합치의|예방치과|임상병리|병리과|진단검사|영상의학|방사선|핵의학|결핵|예방의학',n)][:31]
mask,spec=C.defaultdict(int),C.defaultdict(int)
for r in dep:
    n=r['진료과목코드명']
    if n in MED:
        b=1<<MED.index(n); mask[r[K]]|=b
        if r['과목별 전문의수'].strip() not in('','0'): spec[r[K]]|=b
def nick(n):
    n=n.strip(); m=re.match(r'^(?:\(?(?:의료법인|학교법인|재단법인|사회복지법인|의)\)?\s*)?\S*(?:재단|법인|학원)\s+(.*(?:병원|의원|의료원|센터).*)$',n)
    return re.sub(r'^부속 ','',m[1].strip() if m else n)
# 응급실 병상 수. 상세표(진료시간)를 내지 않은 대형병원(서울아산, 삼성서울 등)의 응급실을 이것으로 보완한다
beds={r['암호화요양기호']:int(r['응급실병상수']) if r['응급실병상수'].strip().isdigit() else 0 for r in fac}
ERK=('상급종합','종합병원','병원','보건의료원')
have={d[K] for d in det}
blank=dict.fromkeys(det[0],'')
det+=[{**blank,K:r[K]} for r in hosp if r[K] not in have and r['종별코드명'] in ERK and (beds.get(r[K],0)>0 or r['종별코드명'] in ERK[:2])]
rows=[]
for d in det:
    r=base.get(d[K])
    if not r: stat['unmatched']+=1; continue
    p=xy(r)
    if not p: stat['no_xy']+=1; continue
    h=[span(d[f'진료시작시간_{x}요일'],d[f'진료종료시간_{x}요일']) for x in DAYS]
    big=r['종별코드명'] in('상급종합','종합병원','병원','보건의료원')   # 치과, 한의원, 의원의 응급실 표시는 오기재가 많아 제외
    er=(1 if big and d['응급실_주간_운영여부']=='Y' else 0)|(2 if big and d['응급실_야간_운영여부']=='Y' else 0)
    k,b=r['종별코드명'],beds.get(d[K],0)
    if er and not b: er=0; stat['ER_no_bed']+=1
    if not er and b and (d[K] not in have or k in('상급종합','종합병원','보건의료원')): er=7; stat['ER_from_beds']+=1   # 4: 병상 수로 추정
    if not any(h) and not er: stat['no_hours']+=1; continue
    sd,g,dg=region(r)
    if er: stat['ER_'+r['종별코드명']]+=1
    a=re.sub(r'^\S+\s+','',r['주소']).strip()
    rows.append([nick(r['요양기관명']),KIND.index(r['종별코드명']),a,tel(r['전화번호'],sd),p[0],p[1],mask[d[K]],spec[d[K]],h,
      lunch(d['점심시간_평일']) or 0,lunch(d['점심시간_토요일']) or 0,lastreg(d['접수시간_평일']) or 0,lastreg(d['접수시간_토요일']) or 0,
      rest(d['휴진안내_일요일']),rest(d['휴진안내_공휴일']),er,tel((d['응급실_야간_전화번호1'] or d['응급실_주간_전화번호1']).strip(),sd)])
rows.sort(key=lambda r:(r[5],r[4]))
pl=C.defaultdict(list)
for r in hosp+phar:
    p=xy(r)
    if not p: continue
    sd,g,dg=region(r)
    pl[(sd,g,'')].append(p)
    if dg: pl[(sd,g,dg)].append(p)
places=[[*k,round(st.median(p[0] for p in v),4),round(st.median(p[1] for p in v),4),len(v)] for k,v in sorted(pl.items())]
def dump(f,a,head=None):
    s='[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in a)+'\n]\n'
    open(f'{out}/{f}','w',encoding='utf-8').write(s); print(f,len(a),len(s.encode())//1024,'KB')
ph=[]
for r in phar:                       # 서울 밖 약국: 위치와 전화번호만 있음
    p=xy(r); sd,g,dg=region(r)
    if p and sd!='서울': ph.append([r['요양기관명'].strip(),15,re.sub(r'^\S+\s+','',r['주소']).strip(),tel(r['전화번호'],sd),*p,0,0,[None]*7,0,0,0,0,0,0,0,''])
nh=len(ph)
for r in csv.DictReader(io.StringIO(open(sys.argv[3],'rb').read().decode('cp949','replace'))):   # 서울: 요일별, 공휴일 영업시간 있음
    try: x,y=round(float(r['병원경도']),5),round(float(r['병원위도']),5)
    except ValueError: stat['ph_no_xy']+=1; continue
    if not(126.7<x<127.3 and 37.4<y<37.75): stat['ph_bad_xy']+=1; continue
    q=lambda d:span(r[f'진료시간({d})S'],r[f'진료시간({d})C'])
    h=[q(x+'요일') for x in DAYS]; hol=q('공휴일')
    ph.append([r['약국명'].strip(),15,re.sub(r'^\S+\s+','',r['주소']).strip(),tel(r['대표전화1'],'서울'),x,y,0,0,h,0,0,0,0,0 if h[0] or not any(h) else -1,hol or (-1 if any(h) else 0),0,''])
ph.sort(key=lambda r:(r[5],r[4])); print('pharm no-hours region',nh,'seoul',len(ph)-nh,'seoul with hours',sum(1 for r in ph if any(r[8])),'sun',sum(1 for r in ph if r[8][0]),'hol',sum(1 for r in ph if isinstance(r[14],list)))
dump('pharmacies.json',ph); dump('hospitals.json',rows); dump('places.json',places)
print('MED',json.dumps(MED,ensure_ascii=False)); print(dict(stat))
print('lunch ok',sum(1 for r in rows if r[9]),'reg ok',sum(1 for r in rows if r[11]))
for i,n in((13,'일'),(14,'공휴일')):
    c=C.Counter(('text' if isinstance(r[i],str) else 'range' if isinstance(r[i],list) else 'time' if r[i]>1 else r[i]) for r in rows); print(n,dict(c)); print(C.Counter(r[i] for r in rows if isinstance(r[i],str)).most_common(25))
print('sun open',sum(1 for r in rows if r[8][0])); print([r[:4]+[r[8],r[9]] for r in rows if '강남구' in r[2]][:4]); print(places[:3],[p for p in places if p[2]=='역삼동'])
