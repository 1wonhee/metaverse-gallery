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
    const u=surface.a.x*.81+surface.a.z*.53+offset;
    const coat=tileNoise(u*.58,elevation*1.1,23,502)*.016;
    const value=side ? wallFinish(surface,side,offset-shift,elevation,works,spot)+coat : .89;
    colors.fill(value,vertex*3,vertex*3+3);
    const horizontal=normals.getX(vertex)?positions.getZ(vertex):offset;
    const vertical=normals.getY(vertex)?positions.getZ(vertex):elevation;
    uv.setXY(vertex,(horizontal+surface.a.x*.37+surface.a.z*.61)/.94,vertical/.94);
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

function tileSeed(col       ,row       ,grid       ) {
  const key=Math.imul((col%grid+grid)%grid+1,668265263)^Math.imul((row%grid+grid)%grid+1,374761393);
  return Math.imul(key^(key>>>13),1274126177)>>>0;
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
  const size=512;
  const colors=new Uint8Array(size*size*4);
  const relief=new Uint8Array(size*size*4);
  const grid=112;
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const broad=tileNoise(x*4/size,y*4/size,4,31);
      const drift=tileNoise(x*10/size,y*10/size,10,147);
      const cloud=tileNoise(x*12/size+drift*.52,y*12/size+broad*.48,12,71);
      const grit=tileNoise(x*61/size,y*61/size,61,127);
      const grain=tileNoise(x,y,size,313);
      const pores=T.MathUtils.smoothstep(-grit,.56,.97);
      const at=(y*size+x)*4;
      if (!floor) {
        const stroke=tileNoise(x*18/size+drift*2.1,y*18/size+broad*1.7,18,205);
        const comb=tileNoise(x*24/size+cloud*.32,y*24/size+2.2*stroke,24,297);
        const sand=tileNoise(x*138/size,y*138/size,138,211);
        const pits=T.MathUtils.smoothstep(-sand,.65,.99);
        const value=249+broad*2.3+cloud*2.7+stroke*2.3+comb*.9+grain*.9-pores*3.6-pits*4;
        colors.set([value,value-.65,value-1.35,255],at);
        relief.set([143+cloud*9+stroke*19+comb*12+grit*13+sand*11-pores*26-pits*28,
          236+stroke*9+sand*5,255,255],at);
        continue;
      }

      const px=x*grid/size,py=y*grid/size;
      const ix=Math.floor(px),iy=Math.floor(py);
      let best=Infinity,chip=0;
      for (let j=-1;j<=1;j++) {
        for (let i=-1;i<=1;i++) {
          const seed=tileSeed(ix+i,iy+j,grid);
          const dx=px-ix-i-.15-.70*(seed&255)/255;
          const dy=py-iy-j-.15-.70*((seed>>>8)&255)/255;
          const cut=(seed&1)?dx+dy:dx-dy;
          const radius=.22+.30*((seed>>>16)&255)/255;
          const distance=(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(cut)*.72)+.1*Math.hypot(dx,dy))/radius;
          if (distance<best) {best=distance;chip=seed>>>24;}
        }
      }
      const fleck=1-T.MathUtils.smoothstep(.62,.98,best);
      const bedding=241+broad*5+cloud*4+grit*2+grain*1.6-pores*3;
      const mineral=chip<51?162+chip*.68:chip<112?208+(chip-51)*.43:232+(chip-112)*.13;
      const warm=chip<51?2:chip<112?7:1;
      const value=T.MathUtils.lerp(bedding,mineral+4*grit,fleck);
      colors.set([value,value-.75-warm*fleck*.45,value-2-warm*fleck,255],at);
      relief.set([151+cloud*12+grain*7+fleck*12-pores*17,153+cloud*16+grit*8-fleck*25,255,255],at);
    }
  }
  return {color:repeatTexture(colors,size,true),detail:repeatTexture(relief,size,false)};
}

export function ceilingTextures() {
  const size=256,color=new Uint8Array(size*size*4),detail=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const cloud=tileNoise(x*9/size,y*9/size,9,33);
      const fibre=tileNoise(x*65/size,y*65/size,65,405);
      const grain=tileNoise(x,y,size,25);
      const pockets=T.MathUtils.smoothstep(-fibre,.43,.97);
      const at=(y*size+x)*4;
      const value=249+2.5*cloud+1.1*grain-8*pockets;
      color.set([value,value-.5,value-1.4,255],at);
      detail.set([150+cloud*10+grain*8-pockets*44,239+fibre*9,255,255],at);
    }
  }
  return {color:repeatTexture(color,size,true),detail:repeatTexture(detail,size,false)};
}

export function finishCeilingGeometry(geometry                 ) {
  const positions=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
  for (let i=0;i<uv.count;i++) uv.setXY(i,positions.getX(i)/1.3,positions.getY(i)/1.3);
}

export function ceilingPaneling(material                       ,center                    ,
  opening               ,round        ,daylight       ) {
  const radius=opening?.reduce((sum,s)=>sum+Math.hypot(s.a.x-center.x,s.a.z-center.z),0)??0;
  material.onBeforeCompile=shader=>{
    shader.uniforms.ceilingCenter={value:new T.Vector2(center.x,center.z)};
    shader.uniforms.ceilingDetails={value:new T.Vector4(opening?.length?radius/opening.length:0,round?1:0,daylight,0)};
    shader.vertexShader='varying vec2 galleryCeilingPoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n galleryCeilingPoint=(modelMatrix*vec4(transformed,1.0)).xz;');
    shader.fragmentShader=`
      varying vec2 galleryCeilingPoint;
      uniform vec2 ceilingCenter;
      uniform vec4 ceilingDetails;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      {
        vec2 p=galleryCeilingPoint-ceilingCenter;
        float r=max(length(p),.00001);
        float inner=ceilingDetails.x;
        vec2 grid=ceilingDetails.y>.5
          ? vec2(atan(p.y,p.x)*15.2788745,(r-inner-.85)/2.15)
          : vec2(p.x/1.8,p.y/2.45);
        vec2 joint=abs(fract(grid+.5)-.5);
        vec2 feather=clamp(fwidth(grid),vec2(.001),vec2(.06));
        vec2 grooves=1.0-smoothstep(vec2(.002),vec2(.007)+feather,joint);
        vec2 contrast=1.0-smoothstep(vec2(.008),vec2(.09),feather);
        float seam=max(grooves.x*contrast.x,grooves.y*contrast.y);
        float edgeLight=inner>.0?(1.0-smoothstep(.0,3.2,abs(r-inner)))*ceilingDetails.z:0.0;
        outgoingLight=outgoingLight*(1.0-.17*seam)+vec3(.060,.064,.072)*edgeLight*(1.0-.70*seam);
      }
      #include <opaque_fragment>
    `);
  };
}

export function brushedMetal() {
  const size=128,pixels=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const grain=tileNoise(x,y*5/size,size,91);
      const band=tileNoise(x*34/size,y*34/size,34,76);
      pixels.set([146+15*grain+6*band,139+17*grain+11*band,255,255],(y*size+x)*4);
    }
  }
  return repeatTexture(pixels,size,false);
}

export function honedStone() {
  const size=256;
  const color=new Uint8Array(size*size*4),detail=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const mass=tileNoise(x*4/size,y*4/size,4,108);
      const mottling=tileNoise(x*18/size,y*18/size,18,53);
      const grain=tileNoise(x*72/size,y*72/size,72,74);
      const rifts=Math.abs(tileNoise(x*7/size,y*7/size,7,619)+mass*.29);
      const veins=(1-T.MathUtils.smoothstep(.01,.11,rifts))*T.MathUtils.smoothstep(mottling,-.35,.63);
      const pores=T.MathUtils.smoothstep(-grain,.55,.98);
      const at=(y*size+x)*4;
      const tint=235+8*mass+5*mottling+3*grain-13*veins-10*pores;
      color.set([tint+3,tint,tint-5,255],at);
      detail.set([148+16*mottling+9*grain-29*pores,184+12*mottling+7*grain+10*veins,255,255],at);
    }
  }
  return {color:repeatTexture(color,size,true),detail:repeatTexture(detail,size,false)};
}

export function reflectCourtyardWindows(material                       ,ring          ,center                    ,daylight       ) {
  const points=ring.map(({a})=>a);
  const radius=points.reduce((sum,p)=>sum+Math.hypot(p.x-center.x,p.z-center.z),0)/points.length;
  const phase=Math.atan2(points[0].z-center.z,points[0].x-center.x);
  const height=ring.reduce((sum,s)=>sum+s.height,0)/ring.length;
  material.onBeforeCompile=shader=>{
    shader.uniforms.courtyardCenter={value:new T.Vector2(center.x,center.z)};
    shader.uniforms.courtyardWindow={value:new T.Vector4(radius,phase,ring.length/(2*Math.PI),height)};
    shader.uniforms.courtyardBrightness={value:.14+.86*daylight};
    shader.vertexShader='varying vec3 galleryFloorPoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n galleryFloorPoint=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader=`
      varying vec3 galleryFloorPoint;
      uniform vec2 courtyardCenter;
      uniform vec4 courtyardWindow;
      uniform float courtyardBrightness;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 towardEye=normalize(cameraPosition-galleryFloorPoint);
      vec3 reflectedRay=reflect(-towardEye,vec3(0.0,1.0,0.0));
      vec2 radial=galleryFloorPoint.xz-courtyardCenter;
      vec2 horizontal=reflectedRay.xz;
      float rayScale=max(dot(horizontal,horizontal),.00001);
      float halfB=dot(radial,horizontal);
      float disc=halfB*halfB-rayScale*(dot(radial,radial)-courtyardWindow.x*courtyardWindow.x);
      float travel=(-halfB-sqrt(max(disc,0.0)))/rayScale;
      vec2 hit=radial+horizontal*travel;
      float paneHeight=galleryFloorPoint.y+travel*reflectedRay.y;
      float phase=(atan(hit.y,hit.x)-courtyardWindow.y)*courtyardWindow.z;
      float joint=abs(fract(phase+.5)-.5);
      float feather=clamp(fwidth(phase)+roughnessFactor*.14,.055,.25);
      float glazing=smoothstep(0.0,feather,joint);
      float vertical=smoothstep(.02,.25,paneHeight)*
        (1.0-smoothstep(courtyardWindow.w-.38,courtyardWindow.w+.45,paneHeight));
      float visible=step(.00001,disc)*step(.025,travel)*vertical;
      float fresnel=.035+.33*pow(1.0-clamp(towardEye.y,0.0,1.0),3.4);
      float roughnessFade=1.0-.79*roughnessFactor;
      float reflection=visible*mix(.23,1.0,glazing)*fresnel*roughnessFade*exp(-.13*max(0.0,travel));
      outgoingLight+=reflection*courtyardBrightness*
        mix(vec3(.58,.67,.78),vec3(.82,.89,.97),clamp(paneHeight/courtyardWindow.w,0.0,1.0));
      #include <opaque_fragment>
    `);
  };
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
