import csv,sys,math,json
def pct(v,q): return v[max(0,math.ceil(q*len(v))-1)]
def stats(r):
    v=sorted(int(x['elapsed']) for x in r); n=len(v)
    err=sum(x['success']!='true' for x in r)
    server=sum(not x['responseCode'].isdigit() or int(x['responseCode'])>=500 for x in r)
    ok3=sum(x['success']=='true' and int(x['elapsed'])<=3000 for x in r)
    dur=(max(int(x['timeStamp'])+int(x['elapsed']) for x in r)-min(int(x['timeStamp']) for x in r))/1000
    return dict(samples=n,errors=err,server_errors=server,pct_ok_within_3s=round(100*ok3/n,3),pct_served_no_server_error=round(100*(n-server)/n,3),avg=round(sum(v)/n),p50=pct(v,.5),p95=pct(v,.95),p99=pct(v,.99),max=v[-1],req_per_s=round(n/dur,2),duration_s=round(dur,1))
rows=list(csv.DictReader(open(sys.argv[1])))
ramp=int(sys.argv[2])*1000; t0=min(int(x['timeStamp']) for x in rows)
steady=[x for x in rows if int(x['timeStamp'])>=t0+ramp]
for title,data in (('all samples',rows),('steady load (after ramp-up)',steady)):
    print(f'## {title}')
    keys=['ALL']+sorted({x['label'] for x in data})
    for k in keys:
        s=stats([x for x in data if k=='ALL' or x['label']==k]); print(k,'|',' '.join(f'{a}={b}' for a,b in s.items()))
codes={}
for x in rows: codes[x['responseCode']]=codes.get(x['responseCode'],0)+1
print('response codes',codes)
