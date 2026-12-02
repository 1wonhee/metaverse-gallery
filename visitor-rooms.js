import {CLEARANCE,collides,onSurface,surfaceAxes} from './scene.js';
                                                    

                                                                                      
                         
                                                                                           
const tolerance=.035;
const cross=(a      ,b      )=>a.x*b.z-a.z*b.x;
const subtract=(a      ,b      )=>({x:a.x-b.x,z:a.z-b.z});

function inside(point      ,polygon        ) {
  let contained=false;
  for(let index=0,previous=polygon.length-1;index<polygon.length;previous=index++) {
    const a=polygon[previous],b=polygon[index];
    if ((a.z>point.z)!==(b.z>point.z) &&
      point.x<(b.x-a.x)*(point.z-a.z)/(b.z-a.z)+a.x) contained=!contained;
  }
  return contained;
}

function floorFaces(walls          ) {
  const points        =[];
  const buckets=new Map                 ();
  const key=(x       ,z       )=>x+':'+z;
  function vertex(point      ) {
    const x=Math.floor(point.x/tolerance),z=Math.floor(point.z/tolerance);
    for (let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++) {
      for (const index of buckets.get(key(x+dx,z+dz))??[]) {
        if (Math.hypot(points[index].x-point.x,points[index].z-point.z)<=tolerance) return index;
      }
    }
    const index=points.push(point)-1;
    const bucket=buckets.get(key(x,z))??[];
    bucket.push(index);
    buckets.set(key(x,z),bucket);
    return index;
  }
  for (const wall of walls) {vertex(wall.a);vertex(wall.b);}
  // Split both walls at crossings and at endpoints of shared walls.
  for(let i=0;i<walls.length;i++) for(let j=i+1;j<walls.length;j++) {
    const a=walls[i],b=walls[j];
    const u=subtract(a.b,a.a),v=subtract(b.b,b.a),delta=subtract(b.a,a.a);
    const determinant=cross(u,v);
    if(Math.abs(determinant)<1e-8) continue;
    const t=cross(delta,v)/determinant,s=cross(delta,u)/determinant;
    if (t>0 && t<1 && s>0 && s<1) vertex({x:a.a.x+t*u.x,z:a.a.z+t*u.z});
  }
  const edges       =[];
  const outgoing=points.map(()=>[]            );
  const occupied=new Set        ();
  for (const surface of walls) {
    const {tangent,normal,distance}=surfaceAxes(surface);
    const splits=points.flatMap((point,index)=>{
      const delta=subtract(point,surface.a);
      const at=delta.x*tangent.x+delta.z*tangent.z;
      const aside=delta.x*normal.x+delta.z*normal.z;
      return Math.abs(aside)<=tolerance && at>=-tolerance && at<=distance+tolerance ?
        [{index,at}] : [];
    }).sort((a,b)=>a.at-b.at);
    for (let index=1;index<splits.length;index++) {
      const a=splits[index-1],b=splits[index];
      const pair=key(Math.min(a.index,b.index),Math.max(a.index,b.index));
      if (b.at-a.at<tolerance*.5 || occupied.has(pair)) continue;
      occupied.add(pair);
      const first=edges.length;
      edges.push({from:a.index,to:b.index,surface,twin:first+1,start:a.at,end:b.at},
        {from:b.index,to:a.index,surface,twin:first,start:b.at,end:a.at});
      outgoing[a.index].push(first);
      outgoing[b.index].push(first+1);
    }
  }
  const angle=(index       )=>{
    const edge=edges[index],delta=subtract(points[edge.to],points[edge.from]);
    return Math.atan2(delta.z,delta.x);
  };
  for (const neighbors of outgoing) neighbors.sort((a,b)=>angle(a)-angle(b));
  const visited=new Set        ();
  const faces                                 =[];
  for (let start=0;start<edges.length;start++) {
    let current=start;
    const boundary       =[];
    while (!visited.has(current)) {
      visited.add(current);
      const edge=edges[current];
      boundary.push(edge);
      const neighbors=outgoing[edge.to];
      const reverse=neighbors.indexOf(edge.twin);
      current=neighbors[(reverse+neighbors.length-1)%neighbors.length];
    }
    const polygon=boundary.map(edge=>points[edge.from]);
    const twiceArea=polygon.reduce((sum,p,i)=>sum+cross(p,polygon[(i+1)%polygon.length]),0);
    if (current===start && twiceArea>4) faces.push({polygon,edges:boundary});
  }
  return faces;
}

export function visitorRooms(scene      )        {
  const walls=scene.surfaces.filter(surface=>surface.kind==='wall');
  const faces=floorFaces(walls);
  const wallOrder=new Map(walls.map((wall,index)=>[wall.id,index]));
  const rooms       =faces.map(face=>{
    const ordered=[...face.edges].sort((a,b)=>wallOrder.get(a.surface.id) -wallOrder.get(b.surface.id) );
    let entrance          =null;
    for (const {surface,start,end} of ordered) {
      const side= Math.sign(end-start);
      const found=surface.openings.filter(door=>door.height>=CLEARANCE && door.offset>=Math.min(start,end) &&
        door.offset<=Math.max(start,end)).sort((a,b)=>a.offset-b.offset);
      for (const door of found) {
        const {normal}=surfaceAxes(surface);
        const position=[.9,1.22,.62,.4].map(distance=>onSurface(surface,door.offset,side*(surface.thickness/2+distance)))
          .find(p=>inside(p,face.polygon) && !collides(p,scene.surfaces));
        if (position) {
          entrance={...position,yaw:Math.atan2(side*normal.x,-side*normal.z)*180/Math.PI};
          break;
        }
      }
      if (entrance) break;
    }
    return {...face,entrance,placements:[]};
  });
  const first=rooms.findIndex(room=>inside(scene.spawn,room.polygon));
  if (first>0) rooms.unshift(...rooms.splice(first,1));
  const surfaces=new Map(scene.surfaces.map(surface=>[surface.id,surface]));
  for (const placement of scene.placements) {
    const surface=surfaces.get(placement.surfaceId);
    if (!surface) continue;
    const point=onSurface(surface,placement.offset,placement.side*(surface.thickness/2+.06));
    rooms.find(room=>inside(point,room.polygon))?.placements.push(placement);
  }
  return rooms;
}
