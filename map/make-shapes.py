"""Real outlines for the passport covers. Usage: python3 -I make-shapes.py DIR (holding world/ and geo/)."""
import json,sys,math
from shapely.geometry import shape,box
from shapely.affinity import scale
import shapefile
S=sys.argv[1]
land={f['properties']['key']:shape(f['geometry']) for f in json.load(open(S+'/world/land.json'))['features']}
polys=lambda g:[p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon']
def d(geoms,x0,y0,w,h,tol,minarea,proj=lambda x,y:(x,y)):
    from shapely.ops import transform
    gs=[transform(lambda x,y,z=None:proj(x,y),g) for g in geoms]
    b=[min(g.bounds[0] for g in gs),min(g.bounds[1] for g in gs),max(g.bounds[2] for g in gs),max(g.bounds[3] for g in gs)]
    k=min(w/(b[2]-b[0]),h/(b[3]-b[1]));ox=x0+(w-k*(b[2]-b[0]))/2;oy=y0+(h-k*(b[3]-b[1]))/2
    f=lambda x,y:(ox+(x-b[0])*k,oy+(b[3]-y)*k)
    out=[]
    for g in gs:
        s=''
        for p in polys(g.simplify(tol/k)):
            if p.area*k*k<minarea: continue
            pts=[f(*c) for c in p.exterior.coords[:-1]]
            s+='M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+'Z'
        out.append(s)
    return out,f
import numpy as np
cos=lambda lat:(lambda x,y:(x*math.cos(math.radians(lat)),y))
def albers(x,y):
    r=np.radians; n=(math.sin(r(29.5))+math.sin(r(45.5)))/2; C=math.cos(r(29.5))**2+2*n*math.sin(r(29.5)); p0=math.sqrt(C-2*n*math.sin(r(37.5)))/n
    y=np.asarray(y);x=np.asarray(x); p=np.sqrt(C-2*n*np.sin(r(y)))/n; t=n*r(x+96); return p*np.sin(t),p0-p*np.cos(t)
out={}
sa=['ar','bo','br','cl','co','ec','gy','py','pe','sr','uy','ve']
g=[land[k].intersection(box(-82,-56,-34,13)) for k in sa]
out['southAmerica'],_=d(g,22,34,56,68,.35,.3,cos(-18))
r=shapefile.Reader(S+'/geo/ne_10m_admin_1_states_provinces.zip')
st={x.record['postal']:shape(x.shape.__geo_interface__) for x in r.iterShapeRecords() if x.record['iso_a2']=='US'}
low=[st[k] for k in sorted(st) if k not in('AK','HI','DC')]
out['states'],f=d(low,13,46,74,48,.22,.12,albers)
c=lambda lon,lat:[round(float(v),1) for v in f(*albers(lon,lat))]
out['usCities']={'ny':c(-74,40.7),'la':c(-118.2,34)}
out['alaska'],_=d([st['AK'].intersection(box(-170,50,-129,72))],14,90,14,11,.25,.1,cos(62))
out['hawaii'],_=d([st['HI'].intersection(box(-161,18,-154,23))],30,95,8,6,.1,.02,cos(20))
cont=[v.intersection(box(-170,-56,180,78)) for k,v in land.items() if k!='~Antarctica']
from shapely import unary_union
w=unary_union([x for x in cont if not x.is_empty]).buffer(.3)
out['world'],_=d([w],11,48,78,44,.3,.25)
def ortho(lon0,lat0):
    def fn(x,y):
        x=np.radians(np.asarray(x)-lon0);y=np.radians(np.asarray(y));a=math.radians(lat0)
        return np.cos(y)*np.sin(x),math.cos(a)*np.sin(y)-math.sin(a)*np.cos(y)*np.cos(x)
    return fn
def globe(lon0,lat0,R,cx,cy):
    from shapely.geometry import Point,Polygon
    # keep the visible half: clip by a great circle, built from a fine ring
    s='';A=math.radians(lat0)
    for p in polys(w.simplify(.4)):
        pts=[]
        for lon,lat in p.segmentize(3).exterior.coords:
            x=math.radians(lon-lon0);y=math.radians(lat);c=math.sin(A)*math.sin(y)+math.cos(A)*math.cos(y)*math.cos(x)
            X=math.cos(y)*math.sin(x);Y=math.cos(A)*math.sin(y)-math.sin(A)*math.cos(y)*math.cos(x)
            if c<0:
                h=math.hypot(X,Y) or 1;X/=h;Y/=h
            pts.append((X,Y,c))
        if not any(q[2]>0 for q in pts): continue
        g=Polygon([(a,b) for a,b,_ in pts]).buffer(0).simplify(.012)
        for q in polys(g):
            if q.area<.002: continue
            s+='M'+'L'.join(f'{cx+a*R:.1f} {cy-b*R:.1f}' for a,b in q.exterior.coords[:-1])+'Z'
    return s
out['globeAfrica']=globe(18,14,1,0,0) if 0 else globe(18,16,27,50,68)
out['globeAmericas']=globe(-82,18,27,50,68)
json.dump(out,open(S+'/shapes.json','w'));print({k:len(json.dumps(v)) for k,v in out.items()},out['usCities'])
