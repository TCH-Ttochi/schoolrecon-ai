"""공공데이터포털 표준데이터와 대학알리미의 학교 찾기 공개 명단을 검색용으로 정리한다."""
import json
import urllib.parse
import urllib.request
from pathlib import Path

def get(url, **params):
    with urllib.request.urlopen(url+'?'+urllib.parse.urlencode(params,doseq=True),timeout=60) as response:
        return json.load(response)

base='https://www.data.go.kr/download/'
header=get(base+'columList.json',pk='15021148',ext='json')
table=header['tableVO']
catalog={}
for page in range(1,(header['totalCount']+9999)//10000+1):
    rows=get(base+'standard.json',publicDataPk='15021148',colNmList=table['colNmList'],totalCount=header['totalCount'],svcTableNm=table['svcTableNm'],perPage=10000,page=page)
    for row in rows:
        if row['OPER_STTUS']=='운영':
            catalog[row['SCHOOL_ID']]=[row['SCHOOL_NM'],row['SCHOOL_SE'],row['RDNMADR'] or row['LNMADR'],row['FOND_TYPE']]

universities=get('https://www.academyinfo.go.kr/main/main0790/selectList.do',searchGbn=0,schSchlDivCdArr='01,02,03,04',svyYr=2026)['resultList']
for row in universities:
    catalog['U'+row['schl_id']]=[row['schl_full_nm'],row['schl_div_nm'],row['zn_nm']+' '+row['psbs_div_nm'],row['estb_div_nm']]
assert len(catalog)>12000 and len(universities)>400
Path('src/catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=None,separators=(',',':')).replace('],"','],\n"'))
print(len(catalog))
