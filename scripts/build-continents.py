#!/usr/bin/env python3
"""Continent silhouettes for the badges, from the app's own map (assets/countries50m.json, Natural Earth).
Prints the CONT_SHAPE line used in app.js: equal area projection around each continent, tiny islands dropped, fitted to a 24 unit box."""
import json, math, os
from shapely.geometry import shape, box
from shapely.ops import unary_union, transform
F=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/countries50m.json')))['features']
C={}
for f in F: C.setdefault(f['properties']['CONTINENT'],[]).append((f['properties']['ADM0_A3'],shape(f['geometry']).buffer(0)))
rus=next(g for a,g in C['Europe'] if a=='RUS')
def laea(lo0,la0):
    a,b=math.radians(lo0),math.radians(la0)
    def p(x,y,z=None):
        x,y=math.radians(x),math.radians(y); k=math.sqrt(2/max(1e-9,1+math.sin(b)*math.sin(y)+math.cos(b)*math.cos(y)*math.cos(x-a)))
        return k*math.cos(y)*math.sin(x-a), -k*(math.cos(b)*math.sin(y)-math.sin(b)*math.cos(y)*math.cos(x-a))
    return lambda xs,ys,z=None: tuple(zip(*[p(x,y) for x,y in zip(xs,ys)])) if hasattr(xs,'__iter__') else p(xs,ys)
# name: (centre, clip box, smallest piece kept as a share of the largest)
V={'Europe':((15,52),(-25,34,60,72),.012),'Asia':((90,35),(25,-11,180,78),.006),'Africa':((18,2),(-26,-36,52,38),.01),
   'North America':((-90,45),(-170,7,-10,84),.004),'South America':((-60,-20),(-82,-56,-34,13),.004),'Oceania':((145,-25),(110,-48,180,0),.004),'Antarctica':((0,-90),(-180,-90,180,-60),.02)}
out={}
for n,(c,bx,mn) in V.items():
    gs=[g for a,g in C[n] if a!='RUS']+([rus] if n in('Europe','Asia') else [])
    B=box(60,40,180,82) if n=='Asia' else None
    u=unary_union([ (g.intersection(B) if B is not None and g is rus else g.intersection(box(*bx))).segmentize(1) for g in gs]).buffer(.05)
    u=transform(laea(*c),u).buffer(0)
    x0,y0,x1,y1=u.bounds; s=21/max(x1-x0,y1-y0); tx,ty=12-s*(x0+x1)/2,12-s*(y0+y1)/2
    u=transform(lambda x,y,z=None:([s*i+tx for i in x],[s*i+ty for i in y]) if hasattr(x,'__iter__') else (s*x+tx,s*y+ty),u).buffer(.22).buffer(-.22).simplify(.13)
    ps=list(getattr(u,'geoms',[u])); m=max(p.area for p in ps); ps=[p for p in ps if p.area>=m*mn]
    x0=min(p.bounds[0] for p in ps);y0=min(p.bounds[1] for p in ps);x1=max(p.bounds[2] for p in ps);y1=max(p.bounds[3] for p in ps); k=21.5/max(x1-x0,y1-y0)
    q=lambda r:'M'+'L'.join(f'{12+k*(x-(x0+x1)/2):.1f} {12+k*(y-(y0+y1)/2):.1f}' for x,y in r.coords[:-1])+'z'
    out[n]=''.join(q(p.exterior)+''.join(q(i) for i in p.interiors if abs(__import__('shapely').Polygon(i).area)>.25) for p in ps)
print('const CONT_SHAPE = '+json.dumps(out,separators=(',',':'))+';')
