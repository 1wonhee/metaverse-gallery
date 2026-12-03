import * as T from 'three';
import {collides, onSurface} from './scene.js';
                                                          

export function wallFinish(surface        , side       , offset       , height       , works            , spot       ) {
  const elevation=T.MathUtils.clamp(height/surface.height,0,1);
  const base=.93+.025*T.MathUtils.smoothstep(height,0,.7)+.025*elevation;
  const contact=.048*(1-T.MathUtils.smoothstep(height,0,.27));
  const ceilingContact=surface.kind==='wall' ? .031*(1-T.MathUtils.smoothstep(surface.height-height,0,.38)) : 0;
  let wash=0;
  for (const work of works) {
    if (work.side!==side) continue;
    const spread=T.MathUtils.clamp(work.width*.56,.57,1.75);
    const rise=T.MathUtils.clamp(work.width*.52,.57,1.28);
    const x=(offset-work.offset)/spread;
    const y=(height-work.height-Math.min(.48,work.width*.26))/rise;
    wash=Math.max(wash,Math.exp(-(x*x+y*y)/2));
  }
  return base-contact-ceilingContact+wash*Math.min(.16,spot*.017);
}

export function finishedWall(surface        , part                                                 ,
  works            , spot       , azimuth       ) {
  const width=part.to-part.from, height=part.top-part.bottom;
  const geometry=new T.BoxGeometry(width,height,surface.thickness,
    Math.min(52,Math.max(4,Math.ceil(width/.23))), Math.min(20,Math.max(4,Math.ceil(height/.21))),1);
  const positions=geometry.getAttribute('position');
  const normals=geometry.getAttribute('normal');
  const uv=geometry.getAttribute('uv');
  const colors=new Float32Array(positions.count*3);
  const shift=Math.tan(T.MathUtils.degToRad(azimuth))*.28;
  for (let vertex=0;vertex<positions.count;vertex++) {
    const offset=(part.from+part.to)/2+positions.getX(vertex);
    const elevation=(part.bottom+part.top)/2+positions.getY(vertex);
    const side=normals.getZ(vertex);
    const value=side ? wallFinish(surface,side,offset-shift,elevation,works,spot) : .89;
    colors.fill(value,vertex*3,vertex*3+3);
    const horizontal=normals.getX(vertex)?positions.getZ(vertex):offset;
    const vertical=normals.getY(vertex)?positions.getZ(vertex):elevation;
    uv.setXY(vertex,horizontal/.8,vertical/.8);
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
  const trim=new T.InstancedMesh(new T.RingGeometry(.053,.069,24),
    new T.MeshBasicMaterial({color:0xc4bfb5}),points.length);
  const recess=new T.InstancedMesh(new T.CircleGeometry(.053,24),
    new T.MeshBasicMaterial({color:0x514d44,toneMapped:false}),points.length);
  const lamps=new T.InstancedMesh(new T.CircleGeometry(.035,24),
    new T.MeshBasicMaterial({color:0xfff6e5,toneMapped:false}),points.length);
  const matrix=new T.Matrix4().makeRotationX(Math.PI/2);
  points.forEach(({x,z},index)=>{
    trim.setMatrixAt(index,matrix.setPosition(x,ceiling-.006,z));
    recess.setMatrixAt(index,matrix.setPosition(x,ceiling-.008,z));
    lamps.setMatrixAt(index,matrix.setPosition(x,ceiling-.010,z));
  });
  return new T.Group().add(trim,recess,lamps);
}

function tileNoise(x       ,y       ,grid       ,seed       ) {
  const ix=Math.floor(x), iy=Math.floor(y);
  const sample=(col       ,row       )=>{
    const key=Math.imul((col%grid+grid)%grid+1,374761393)^Math.imul((row%grid+grid)%grid+1,668265263)^seed;
    return ((Math.imul(key^(key>>>13),1274126177)>>>16)/65535)*2-1;
  };
  const u=T.MathUtils.smoothstep(x-ix,0,1), v=T.MathUtils.smoothstep(y-iy,0,1);
  return T.MathUtils.lerp(T.MathUtils.lerp(sample(ix,iy),sample(ix+1,iy),u),
    T.MathUtils.lerp(sample(ix,iy+1),sample(ix+1,iy+1),u),v);
}

function repeatTexture(pixels           ,size       ,visual        ) {
  const texture=new T.DataTexture(pixels,size,size);
  if (visual) texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

export function finishTextures(floor        ) {
  const size=256;
  const colors=new Uint8Array(size*size*4);
  const relief=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const broad=tileNoise(x*4/size,y*4/size,4,31);
      const drift=tileNoise(x*10/size,y*10/size,10,147);
      const cloud=tileNoise(x*12/size+drift*.52,y*12/size+broad*.48,12,71);
      const grit=tileNoise(x*61/size,y*61/size,61,127);
      const grain=tileNoise(x,y,size,313);
      const pores=T.MathUtils.smoothstep(-grit,.56,.97);
      const value=floor?246+broad*4+cloud*3.4+grit*2.25+grain*1.8-pores*6:
        251+broad*1.6+cloud*1.25+grain*1.65-pores*2.6;
      const at=(y*size+x)*4;
      colors.set([value,value-(floor ? .62 : .15),value-(floor ? 1.5 : .55),255],at);
      relief.set([148+cloud*13+grit*13+grain*9-pores*32,
        floor?207+cloud*14+grit*7:238+cloud*7+grit*4,255,255],at);
    }
  }
  return {color:repeatTexture(colors,size,true),detail:repeatTexture(relief,size,false)};
}

export function slimFrame(width       ,height       ,edge       ,depth       ) {
  const outerX=width/2+edge, outerY=height/2+edge;
  const inset=Math.min(.002,width*.08,height*.08);
  const innerX=width/2-inset, innerY=height/2-inset;
  const outline=new T.Shape();
  outline.moveTo(-outerX,-outerY);
  outline.lineTo(-outerX,outerY);
  outline.lineTo(outerX,outerY);
  outline.lineTo(outerX,-outerY);
  outline.closePath();
  const opening=new T.Path();
  opening.moveTo(-innerX,-innerY);
  opening.lineTo(innerX,-innerY);
  opening.lineTo(innerX,innerY);
  opening.lineTo(-innerX,innerY);
  opening.closePath();
  outline.holes.push(opening);
  return new T.ExtrudeGeometry(outline,{depth,bevelSize:inset,bevelThickness:.002,bevelSegments:1});
}

export function visitorShadowTexture() {
  const size=32;
  const pixels=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const radius=Math.hypot((x+.5)*2/size-1,(y+.5)*2/size-1);
      const alpha=1-T.MathUtils.smoothstep(radius,.12,1);
      pixels.set([255,255,255,Math.round(255*alpha)],(y*size+x)*4);
    }
  }
  const texture=new T.DataTexture(pixels,size,size);
  texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function printShadowTexture() {
  const size=48;
  const pixels=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const horizontal=T.MathUtils.smoothstep(Math.min(x,size-1-x),0,10);
      const vertical=T.MathUtils.smoothstep(Math.min(y,size-1-y),0,10);
      pixels.set([255,255,255,Math.round(255*horizontal*vertical)],(y*size+x)*4);
    }
  }
  const texture=new T.DataTexture(pixels,size,size);
  texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function wallContactTexture() {
  const size=32;
  const pixels=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    const across=(y/(size-1))**2.2;
    for (let x=0;x<size;x++) {
      const end=T.MathUtils.smoothstep(Math.min(x,size-1-x)/(size-1),0,.25);
      pixels.set([255,255,255,Math.round(255*across*end)],(y*size+x)*4);
    }
  }
  const texture=new T.DataTexture(pixels,size,size);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function wallContactStrip(width       ,depth       ,fadeLeft        ,fadeRight        ) {
  const geometry=new T.PlaneGeometry(width,depth,3,1);
  const positions=geometry.getAttribute('position');
  const uv=geometry.getAttribute('uv');
  const feather=Math.min(.18,width/3);
  const x=[-width/2,-width/2+(fadeLeft?feather:0),width/2-(fadeRight?feather:0),width/2];
  const u=[fadeLeft?0:.25,.25,.75,fadeRight?1:.75];
  for (let vertex=0;vertex<positions.count;vertex++) {
    const column=vertex%4;
    positions.setX(vertex,x[column]);
    uv.setX(vertex,u[column]);
  }
  return geometry;
}
