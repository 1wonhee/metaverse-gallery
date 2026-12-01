import * as T from 'three';
import {collides, onSurface, surfaceAxes} from './scene.js';
                                                          

export function wallFinish(surface        , side       , offset       , height       , works            , spot       ) {
  const lift=Math.sin(Math.PI*Math.min(1,Math.max(0,height/surface.height)))*.08;
  const base=.83+lift+.06*Math.min(1,height/.7);
  let wash=0;
  for (const work of works) {
    if (work.side!==side) continue;
    const spread=Math.max(.55,work.width*.66);
    const x=(offset-work.offset)/spread;
    const y=(height-work.height-.44)/.88;
    wash=Math.max(wash,Math.exp(-(x*x+y*y)/2));
  }
  return base+wash*Math.min(.26,spot*.022);
}

export function finishedWall(surface        , part                                                 ,
  works            , spot       , azimuth       ) {
  const width=part.to-part.from, height=part.top-part.bottom;
  const geometry=new T.BoxGeometry(width,height,surface.thickness,
    Math.min(52,Math.max(4,Math.ceil(width/.23))), Math.min(20,Math.max(4,Math.ceil(height/.21))),1);
  const positions=geometry.getAttribute('position');
  const normals=geometry.getAttribute('normal');
  const colors=new Float32Array(positions.count*3);
  const shift=Math.tan(T.MathUtils.degToRad(azimuth))*.28;
  for (let vertex=0;vertex<positions.count;vertex++) {
    const offset=(part.from+part.to)/2+positions.getX(vertex);
    const elevation=(part.bottom+part.top)/2+positions.getY(vertex);
    const side=normals.getZ(vertex);
    const value=side ? wallFinish(surface,side,offset-shift,elevation,works,spot) : .82;
    colors.fill(value,vertex*3,vertex*3+3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  return geometry;
}

export function downlights(scene      , ceiling       ) {
  const points                      =[];
  for (const placement of scene.placements) {
    const wall=scene.surfaces.find(s=>s.id===placement.surfaceId);
    if (!wall) continue;
    const depth=placement.side*(wall.thickness/2+.85);
    const point=onSurface(wall,placement.offset,depth);
    if (collides(point,scene.surfaces,.18) || points.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<.85)) continue;
    points.push(point);
  }
  if (!points.length || scene.appearance.spot<=0) return null;
  const trim=new T.InstancedMesh(new T.CircleGeometry(.082,20),new T.MeshBasicMaterial({color:0x827c71}),points.length);
  const lamps=new T.InstancedMesh(new T.CircleGeometry(.054,20),new T.MeshBasicMaterial({color:0xfff5df,toneMapped:false}),points.length);
  const matrix=new T.Matrix4().makeRotationX(Math.PI/2);
  points.forEach(({x,z},index)=>{
    trim.setMatrixAt(index,matrix.setPosition(x,ceiling-.009,z));
    lamps.setMatrixAt(index,matrix.setPosition(x,ceiling-.011,z));
  });
  return new T.Group().add(trim,lamps);
}

export function printShadowTexture() {
  const size=48;
  const pixels=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const distance=Math.min(x,y,size-1-x,size-1-y);
      const alpha=Math.min(1,distance/8);
      pixels.set([255,255,255,Math.round(255*alpha*alpha)],(y*size+x)*4);
    }
  }
  const texture=new T.DataTexture(pixels,size,size);
  texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}
