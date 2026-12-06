import * as T from 'three';
import {mergeGeometries} from './vendor/utils/BufferGeometryUtils.js';
import {DEFAULT_COURTYARD_TIME,onSurface,surfaceAxes} from './scene.js';
                                              
import {brushedMetal,honedStone} from './gallery-finish.js';
import {makeCourtyardSeasons} from './courtyard-seasons.js';

function outline(shape       ,points            ) {
  shape.moveTo(points[0].x,points[0].y);
  for (const point of points.slice(1)) shape.lineTo(point.x,point.y);
  shape.closePath();
  return shape;
}

export function courtyardRoof(ring               ,width       ,depth       ,center      ,boundary           ) {
  const x=width/2,z=depth/2;
  const points=boundary?boundary.map(({a})=>new T.Vector2(a.x-center.x,a.z-center.z)):
    [[-x,-z],[-x,z],[x,z],[x,-z]].map(([x,z])=>new T.Vector2(x,z));
  const roof=outline(new T.Shape(),points);
  if (ring) roof.holes.push(outline(new T.Path(),ring.map(({a})=>new T.Vector2(a.x-center.x,a.z-center.z))));
  return new T.ShapeGeometry(roof);
}

export function roundGalleryFloor(boundary          ,width       ,depth       ,center      ) {
  const floor=outline(new T.Shape(),boundary.map(({a})=>new T.Vector2(a.x-center.x,center.z-a.z)));
  const geometry=new T.ShapeGeometry(floor);
  const uv=geometry.getAttribute('uv');
  for (let i=0;i<uv.count;i++) uv.setXY(i,.5+uv.getX(i)/width,.5+uv.getY(i)/depth);
  return geometry;
}

function beveledSection(width       ,height       ,depth       ,edge       ,worldUV=false) {
  const x=width/2-edge,y=height/2-edge;
  const path=outline(new T.Shape(),[new T.Vector2(-x,-y),new T.Vector2(x,-y),
    new T.Vector2(x,y),new T.Vector2(-x,y)]);
  const section=new T.ExtrudeGeometry(path,{depth:depth-2*edge,bevelThickness:edge,
    bevelSize:edge,bevelSegments:2,steps:1});
  section.translate(0,0,edge-depth/2);
  if (worldUV) {
    const positions=section.getAttribute('position'),normals=section.getAttribute('normal'),uv=section.getAttribute('uv');
    for (let i=0;i<uv.count;i++) {
      const across=Math.abs(normals.getX(i))>.7?positions.getZ(i):positions.getX(i);
      const along=Math.abs(normals.getY(i))>.7?positions.getZ(i):positions.getY(i);
      uv.setXY(i,across*2.2,along*2.2);
    }
  }
  return section;
}

export function courtyardLighting(time=DEFAULT_COURTYARD_TIME) {
  const localHour=time/60-12.5;
  const hourAngle=T.MathUtils.degToRad(localHour*15);
  const latitude=T.MathUtils.degToRad(35);
  const winterTilt=T.MathUtils.degToRad(-23.4);
  const elevation=Math.asin(Math.sin(latitude)*Math.sin(winterTilt)+
    Math.cos(latitude)*Math.cos(winterTilt)*Math.cos(hourAngle));
  const azimuth=T.MathUtils.degToRad(-localHour*17.9);
  const bearing=new T.Vector3(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),
    Math.cos(azimuth)*Math.cos(elevation));
  const daylight=T.MathUtils.smoothstep(elevation,-.21,.14);
  const direct=T.MathUtils.smoothstep(elevation,-.012,.14);
  const warm=1-T.MathUtils.smoothstep(elevation,.17,.58);
  const tint=new T.Color('#fff2de').lerp(new T.Color('#ffca96'),warm);
  return {bearing,daylight,direct,warm,tint};
}

                                                            

export function courtyardSun(center      ,width       ,depth       ,mapSize       ,light                  ) {
  const sun=new T.DirectionalLight(light.tint,light.direct*T.MathUtils.lerp(1.92,1.68,light.warm));
  sun.target.position.set(center.x,0,center.z);
  sun.position.copy(sun.target.position).addScaledVector(light.bearing,64);
  if (!mapSize || light.direct<.02) return sun;
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(mapSize);
  const radius=Math.hypot(width,depth)/2+9;
  const camera=sun.shadow.camera;
  camera.left=camera.bottom=-radius;
  camera.right=camera.top=radius;
  camera.near=1;
  camera.far=145;
  camera.updateProjectionMatrix();
  sun.shadow.bias=-.00012;
  sun.shadow.normalBias=.022;
  sun.shadow.radius=2.3;
  return sun;
}

export function courtyardWindows(ring          ,light                  ,envMap           ) {
  const windows=new T.Group();
  const brush=brushedMetal();
  const frame=new T.MeshStandardMaterial({color:'#5c5d58',metalness:.70,roughness:.76,envMap,envMapIntensity:.78,
    roughnessMap:brush,bumpMap:brush,bumpScale:.0008});
  frame.addEventListener('dispose',()=>brush.dispose());
  const stoneMaps=honedStone();
  const stone=new T.MeshStandardMaterial({color:'#c6bbab',roughness:.86,map:stoneMaps.color,envMap,envMapIntensity:.22,
    roughnessMap:stoneMaps.detail,bumpMap:stoneMaps.detail,bumpScale:.005});
  stone.addEventListener('dispose',()=>{stoneMaps.color.dispose();stoneMaps.detail.dispose();});
  const gasket=new T.MeshStandardMaterial({color:'#30312d',roughness:.91});
  const glass=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{skyBrightness:{value:light.daylight},glassSun:{value:light.bearing},glassTint:{value:light.tint}},
    vertexShader:`
      varying vec3 pointOnGlass;
      varying vec3 facing;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.0);
        pointOnGlass=world.xyz;
        facing=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 pointOnGlass;
      varying vec3 facing;
      uniform float skyBrightness;
      uniform vec3 glassSun,glassTint;
      void main(){
        vec3 view=normalize(cameraPosition-pointOnGlass);
        vec3 perpendicular=normalize(facing);
        float grazing=1.0-clamp(abs(dot(view,perpendicular)),0.0,1.0);
        vec3 reflected=reflect(-view,perpendicular);
        float sky=smoothstep(-.08,.72,reflected.y);
        float horizonDistance=(reflected.y-.10)*6.5;
        float horizon=exp(-horizonDistance*horizonDistance);
        float glint=pow(max(0.0,dot(reflected,glassSun)),23.0);
        float fresnel=.018+.45*pow(grazing,5.0);
        vec3 exterior=mix(vec3(.27,.33,.34),vec3(.78,.88,1.0),sky);
        vec3 interior=mix(vec3(.27,.25,.22),vec3(.74,.69,.59),sky);
        vec3 reflection=mix(interior,exterior,skyBrightness*.83);
        reflection+=skyBrightness*(vec3(.19,.23,.29)*horizon+.45*glassTint*glint);
        gl_FragColor=vec4(reflection,fresnel+.018*skyBrightness*horizon);
        #include <colorspace_fragment>
      }`
  });
  const daylight=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{daylightAmount:{value:light.daylight},sunTint:{value:light.tint}},
    vertexShader:`
      attribute float sunlight;
      varying float sun;
      varying vec2 lightUV;
      void main(){
        lightUV=uv;
        sun=sunlight;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      varying float sun;
      varying vec2 lightUV;
      uniform float daylightAmount;
      uniform vec3 sunTint;
      void main(){
        float feather=mix(.035,.18,lightUV.y);
        float edge=smoothstep(0.0,feather,lightUV.x)*(1.0-smoothstep(1.0-feather,1.0,lightUV.x));
        float falloff=smoothstep(0.0,.075,lightUV.y)*pow(1.0-lightUV.y,1.6);
        vec3 light=mix(vec3(.72,.82,.96),sunTint,sun);
        gl_FragColor=vec4(light,edge*falloff*mix(.026,.060,sun)*daylightAmount);
        #include <colorspace_fragment>
      }`
  });
  const frames                   =[],sills                   =[],seals                   =[],
    panes                   =[],patches                   =[];
  const travel=new T.Vector2(-light.bearing.x,-light.bearing.z).normalize();
  for (const surface of ring) {
    const {tangent,normal,distance}=surfaceAxes(surface);
    const rotation=-Math.atan2(tangent.z,tangent.x);
    const toWorld=(geometry                 )=>geometry.rotateY(rotation).translate(surface.a.x,0,surface.a.z);
    const section=(width       ,height       ,depth       ,edge       ,x       ,y       ,stone=false)=>
      toWorld(beveledSection(width,height,depth,edge,stone).translate(x,y,0));
    const seal=(width       ,height       ,depth       ,x       ,y       ,z=0)=>
      toWorld(new T.BoxGeometry(width,height,depth).translate(x,y,z));
    const base=.145,top=.074,viewHeight=surface.height-base-top;
    const count=Math.max(1,Math.ceil(distance/2.15));
    const bay=distance/count;
    const sillDepth=surface.thickness+.13;
    sills.push(section(distance+.022,base-.028,sillDepth-.028,.004,distance/2,(base-.028)/2,true));
    sills.push(section(distance+.026,.032,sillDepth,.006,distance/2,base-.016,true));
    frames.push(section(distance+.018,top,surface.thickness,.004,distance/2,surface.height-top/2));
    frames.push(section(distance+.018,.022,.081,.003,distance/2,base+.011));
    seals.push(seal(distance,.011,.024,distance/2,base+.025));
    seals.push(seal(distance,.010,.024,distance/2,surface.height-top-.004));
    const incidence=Math.max(0,-normal.x*travel.x-normal.z*travel.y);
    const brightness=T.MathUtils.smoothstep(incidence,.06,.95)*light.direct;
    const reach=1.65+1.75*brightness;
    const skew=(tangent.x*travel.x+tangent.z*travel.y)*1.48*brightness;
    for (let i=0;i<count;i++) {
      const mullion=i===0 ? .047 : .056;
      frames.push(section(mullion,viewHeight,.096,.004,i*bay,base+viewHeight/2));
      seals.push(seal(.011,viewHeight,.029,i*bay+mullion/2+.003,base+viewHeight/2));
      seals.push(seal(.011,viewHeight,.029,i*bay-mullion/2-.003,base+viewHeight/2));
      const pane=new T.PlaneGeometry(bay,viewHeight).translate((i+.5)*bay,base+viewHeight/2,0);
      panes.push(toWorld(pane));
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute([
        i*bay+.037,.004,-surface.thickness/2,(i+1)*bay-.037,.004,-surface.thickness/2,
        (i+1)*bay-.037+skew,.004,-reach,i*bay+.037+skew,.004,-reach
      ],3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
      geometry.setAttribute('sunlight',new T.Float32BufferAttribute([brightness,brightness,brightness,brightness],1));
      geometry.setIndex([0,1,2,0,2,3]);
      patches.push(toWorld(geometry));
    }
  }
  const batches                                  =[[frames,frame],[sills,stone],[seals,gasket],[panes,glass],[patches,daylight]];
  for (const [parts,material] of batches) {
    const geometry=mergeGeometries(parts);
    for (const part of parts) part.dispose();
    const mesh=new T.Mesh(geometry,material);
    if (material===daylight) mesh.renderOrder=1;
    if (material===frame || material===stone) {
      mesh.castShadow=true;
      mesh.receiveShadow=true;
    }
    windows.add(mesh);
  }
  return windows;
}

function groundGrain() {
  const size=128;
  const data=new Uint8Array(size*size*4);
  const random=(x       ,y       )=>{
    const n=Math.imul((x&127)+1,374761393)^Math.imul((y&127)+1,668265263);
    return ((Math.imul(n^(n>>>13),1274126177)>>>0)%65536)/65536;
  };
  const cellNoise=(x       ,y       )=>random(x&31,y&31);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const cellX=Math.floor(x/4),cellY=Math.floor(y/4);
    let nearest=Infinity,tone=0;
    for (let j=-1;j<=1;j++) for (let i=-1;i<=1;i++) {
      const cx=cellX+i,cy=cellY+j;
      const ox=x-(cx+.16+.68*cellNoise(cx,cy))*4;
      const oy=y-(cy+.16+.68*cellNoise(cy+12,cx))*4;
      const d=ox*ox+oy*oy;
      if (d<nearest) {nearest=d;tone=cellNoise(cx+31,cy+19);}
    }
    const shade=214+25*tone-19*Math.min(1,nearest/13)+6*random(x,y);
    data.set([shade+3,shade+1,shade-3,255],(y*size+x)*4);
  }
  const texture=new T.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.colorSpace=T.SRGBColorSpace;
  texture.needsUpdate=true;
  return texture;
}

function lawnTurf() {
  const size=256;
  const pixels=new Uint8Array(size*size*4);
  const shade=(x       ,y       )=>{
    const key=Math.imul((x&255)+1,374761393)^Math.imul((y&255)+1,668265263);
    return ((Math.imul(key^(key>>>13),1274126177)>>>16)&65535)/65535;
  };
  for (let y=0;y<size;y++) {
    for (let x=0;x<size;x++) {
      const strand=.5*shade(x+Math.floor(y/3),y>>2)+.3*shade(x>>1,y>>1)+.2*shade(x,y);
      const patch=.54+.20*Math.cos(x*2*Math.PI/size+Math.sin(y*2*Math.PI/size))
        +.17*Math.cos((x+2*y)*2*Math.PI/size);
      const value=192+46*strand+25*patch;
      pixels.set([value-3,value,value-8,255],(y*size+x)*4);
    }
  }
  const texture=new T.DataTexture(pixels,size,size);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

function distanceToEdge(point          ,ring            ) {
  let inside=false,min=Infinity;
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[j],b=ring[i],dx=b.x-a.x,dy=b.y-a.y;
    if ((a.y>point.y)!==(b.y>point.y) && point.x<(point.y-a.y)*dx/dy+a.x) inside=!inside;
    const t=T.MathUtils.clamp(((point.x-a.x)*dx+(point.y-a.y)*dy)/Math.max(.00001,dx*dx+dy*dy),0,1);
    min=Math.min(min,(point.x-a.x-dx*t)**2+(point.y-a.y-dy*t)**2);
  }
  return inside?Math.sqrt(min):-1;
}

function lawnGrass(rim            ,center      ,area       ,bareX       ,bareZ       ) {
  let seed=2379;
  const random=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const blades                   =[];
  const bladeCount=4;
  const rootColor=new T.Color('#a5a97b');
  const tipColor=new T.Color('#eef2c4');
  const positionColor=new T.Color();
  for (let i=0;i<bladeCount;i++) {
    const blade=new T.BufferGeometry();
    const height=.082+random()*.081;
    const bend=.025+random()*.071;
    const width=.010+random()*.009;
    blade.setAttribute('position',new T.Float32BufferAttribute([
      -width*.42,0,0,width*.42,0,0,-width*.5,height*.40,bend*.20,width*.5,height*.40,bend*.20,
      -width*.27,height*.75,bend*.58,width*.27,height*.75,bend*.58,.001,height,bend
    ],3));
    blade.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6]);
    const colors=new Float32Array(21);
    [0,0,.4,.4,.75,.75,1].forEach((fraction,index)=>{
      positionColor.copy(rootColor).lerp(tipColor,fraction);
      positionColor.toArray(colors,index*3);
    });
    blade.setAttribute('color',new T.BufferAttribute(colors,3));
    blade.computeVertexNormals();
    blade.rotateY(i*2.4).translate((random()-.5)*.12,0,(random()-.5)*.12);
    blades.push(blade);
  }
  const tuft=mergeGeometries(blades);
  // Keep the bent outline while reducing vertices processed for distant clumps.
  for (const blade of blades) blade.setIndex([0,1,4,1,5,4,4,5,6]);
  const distantTuft=mergeGeometries(blades);
  for (const blade of blades) blade.dispose();

  const boundary=new T.Box2().setFromPoints(rim);
  const spacing=Math.max(.225,Math.sqrt(area/10500));
  const plot=new T.Vector2();
  const tileSize=Math.max(2,Math.sqrt(area)/3.5);
  const tiles=new Map                                           ();
  for (let y=boundary.min.y;y<boundary.max.y;y+=spacing) {
    for (let x=boundary.min.x;x<boundary.max.x;x+=spacing) {
      plot.set(x+random()*spacing,y+random()*spacing);
      const depth=distanceToEdge(plot,rim);
      if (depth<.12) continue;
      const dx=plot.x-center.x,dz=-plot.y-center.z;
      const soilRadius=Math.hypot(dx/bareX,dz/bareZ);
      if (soilRadius<1.06 || random()*.28>soilRadius-1.06) continue;
      const variation=.5+.5*Math.sin(dx*1.9+Math.cos(dz*1.31))*Math.cos(dz*1.54-.45*dx);
      if (random()<.068+.19*variation*(depth>.8 ? 1 : .30)) continue;
      const key=Math.floor((plot.x-boundary.min.x)/tileSize)+','+Math.floor((plot.y-boundary.min.y)/tileSize);
      const plant={x:plot.x,z:-plot.y,depth};
      const tile=tiles.get(key);
      if (tile) tile.push(plant);
      else tiles.set(key,[plant]);
    }
  }
  const time={value:0};
  const seasons={value:new T.Vector4(0,1,0,0)};
  const material=new T.MeshStandardMaterial({roughness:.87,side:T.DoubleSide,vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.lawnTime=time;
    shader.uniforms.lawnSeasons=seasons;
    shader.vertexShader=`
      uniform float lawnTime;
      uniform vec4 lawnSeasons;
      varying float grassHeight;
      varying float grassFrost;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 tuftCenter=(modelMatrix*instanceMatrix[3]).xyz;
      float gust=sin(lawnTime*1.13+tuftCenter.x*.55+tuftCenter.z*.71);
      float ripple=sin(lawnTime*2.17+tuftCenter.x*.82-tuftCenter.z*.52);
      float flex=smoothstep(.01,.18,position.y);
      float wind=(.017*gust+.012*ripple)*flex*(1.0-lawnSeasons.w*.81);
      transformed.xz+=vec2(wind,wind*.64);
      grassHeight=flex;
      grassFrost=smoothstep(.13,.84,.54+.24*sin(tuftCenter.x*.83+tuftCenter.z*.43)
        +.19*cos(tuftCenter.z*1.25-tuftCenter.x*.91));
      transformed.y*=1.0-lawnSeasons.w*mix(.61,.92,grassFrost);
    `);
    shader.fragmentShader=`
      uniform vec4 lawnSeasons;
      varying float grassHeight;
      varying float grassFrost;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 grassTone=vec3(1.08,1.12,.86)*lawnSeasons.x+vec3(.89,1.02,.83)*lawnSeasons.y
        +vec3(1.44,.96,.52)*lawnSeasons.z+vec3(1.25,.97,.69)*lawnSeasons.w;
      diffuseColor.rgb*=grassTone;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.80,.84),grassHeight*lawnSeasons.w*grassFrost*.64);
    `);
  };
  const group=new T.Group();
  group.name='Courtyard grass';
  const stamp=new T.Object3D();
  const tilePoint=new T.Vector3();
  const grassTiles                                                       =[];
  const greens=['#637746','#74824b','#83934e','#526b3b','#7b8350','#839157'].map(v=>new T.Color(v));
  for (const plants of tiles.values()) {
    const mesh=new T.InstancedMesh(tuft,material,plants.length);
    // Draw a shuffled prefix so lowering the instance count thins the whole tile.
    for (let i=plants.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [plants[i],plants[j]]=[plants[j],plants[i]];
    }
    for (let index=0;index<plants.length;index++) {
      const {x,z,depth}=plants[index];
      const size=.82+random()*.74;
      stamp.position.set(x,.019,z);
      stamp.scale.set(size,size*(.74+random()*.44)*T.MathUtils.lerp(1.12,.9,T.MathUtils.smoothstep(depth,0,2)),size);
      stamp.rotation.y=random()*Math.PI*2;
      stamp.updateMatrix();
      mesh.setMatrixAt(index,stamp.matrix);
      mesh.setColorAt(index,greens[Math.floor(random()*greens.length)]);
    }
    mesh.computeBoundingSphere();
    const bounds=mesh.boundingSphere ;
    bounds.radius+=.06;
    mesh.receiveShadow=true;
    group.add(mesh);
    grassTiles.push({mesh,center:bounds.center.clone(),count:plants.length});
  }
  material.addEventListener('dispose',()=>{
    if (!grassTiles.some(({mesh})=>mesh.geometry===tuft)) tuft.dispose();
    if (!grassTiles.some(({mesh})=>mesh.geometry===distantTuft)) distantTuft.dispose();
  });
  tilePoint.set(Infinity,0,Infinity);
  return {group,time,seasons,updateDetail(camera          ) {
    if (Math.hypot(camera.x-tilePoint.x,camera.z-tilePoint.z)<.32) return;
    tilePoint.copy(camera);
    for (const {mesh,center,count} of grassTiles) {
      const distance=Math.hypot(center.x-camera.x,center.z-camera.z);
      const detailed=distance<(mesh.geometry===tuft ? 9.4 : 8.2);
      mesh.geometry=detailed ? tuft : distantTuft;
      mesh.count=detailed ? count : Math.ceil(count*.68);
    }
  }};
}

function taperedWood(path                   ,thickness       ,segments       ,sides       ) {
  const wood=new T.TubeGeometry(path,segments,thickness,sides);
  const positions=wood.getAttribute('position'),uv=wood.getAttribute('uv');
  const point=new T.Vector3();
  const barkRepeat=path.getLength()/2.8;
  for (let i=0;i<=segments;i++) {
    const along=i/segments;
    const center=path.getPointAt(along);
    const taper=.035+.965*(1-along)**1.23;
    for (let j=0;j<=sides;j++) {
      const index=i*(sides+1)+j;
      const grain=1+.11*Math.sin(j*2*Math.PI/sides*3+along*5);
      point.fromBufferAttribute(positions,index).sub(center).multiplyScalar(taper*grain).add(center);
      positions.setXYZ(index,point.x,point.y,point.z);
      uv.setXY(index,j/sides,along*barkRepeat);
    }
  }
  wood.computeVertexNormals();
  return wood;
}

function dressOldOak(tree        ,yard        ,center      ,crownRadius       ) {
  let bark                                                          ;
  tree.traverse(obj=>{
    if (obj instanceof T.Mesh && !obj.material.alphaTest) bark=obj;
  });
  if (!bark) return;
  const trunk=bark;
  tree.updateWorldMatrix(true,true);
  const positions=trunk.geometry.getAttribute('position');
  const barkPoints            =[];
  for (let i=0;i<positions.count;i+=2) {
    barkPoints.push(yard.worldToLocal(trunk.localToWorld(new T.Vector3().fromBufferAttribute(positions,i))));
  }
  const top=barkPoints.reduce((height,point)=>Math.max(height,point.y),0);
  const turn=Math.PI*2;
  const width=Math.min(1.35,crownRadius/11.5);
  // Retain the established bough layout after removing the added roots.
  let seed=1506512189;
  const random=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const at=(angle       ,radius       ,y       )=>new T.Vector3(center.x+Math.cos(angle)*radius,y,center.z+Math.sin(angle)*radius);
  const wood                   =[];
  const leaves         =[],colors         =[];
  const greens=['#354a27','#48652c','#567235','#648744','#788e49'].map(color=>new T.Color(color));

  for (let i=0;i<16;i++) {
    const angle=i*turn/16+(random()-.5)*.31;
    const reach=crownRadius*(.55+random()*.29);
    const elevation=top*(.28+random()*.36);
    const joint=at(angle,reach*.36,elevation*.93);
    const start=barkPoints.reduce((best,p)=>p.distanceToSquared(joint)<best.distanceToSquared(joint)?p:best);
    const path=new T.CatmullRomCurve3([
      start.clone().lerp(at(angle,0,start.y),.055),at(angle-.15,reach*.64,elevation*1.07),
      at(angle+.08,reach*.93,elevation*.93),at(angle+.13,reach,elevation*.72)
    ]);
    wood.push(taperedWood(path,(.12+random()*.13)*width,12,7));
    for (let spray=0;spray<5;spray++) {
      const fork=path.getPointAt(.46+spray*.12);
      const curveAngle=angle+(random()-.5)*.39;
      const outer=Math.min(reach+width*(.26+random()*1.8),crownRadius*.97);
      const longDrop=spray===2 || (spray===4 && i%3!==0);
      const low=longDrop?(1.45+random()*1.55)*width:Math.max(1.4*width,fork.y-(1.45+random()*3.15)*width);
      const vine=new T.CatmullRomCurve3([fork,at(curveAngle,outer*.94,T.MathUtils.lerp(low,fork.y,.60)),
        at(curveAngle+.045,outer,low)]);
      wood.push(taperedWood(vine,(.019+random()*.023)*width,8,5));
      for (let leaf=0;leaf<38;leaf++) {
        const along=.12+.87*(leaf+random())/38;
        const axis=vine.getTangentAt(along);
        const point=vine.getPointAt(along);
        const spread=(.065+random()*.29)*width;
        point.x+=(random()-.5)*spread;
        point.z+=(random()-.5)*spread;
        const twist=random()*turn;
        const across=new T.Vector3(Math.cos(twist),0,Math.sin(twist));
        const fan=leaf%4===0;
        const length=(.20+random()*.34)*width;
        const halfWidth=length*(fan?.37:.115);
        const begin=point.clone().addScaledVector(axis,-length*.31);
        const tip=point.clone().addScaledVector(axis,length*.69).addScaledVector(across,(random()-.5)*length*.61);
        const left=point.clone().addScaledVector(axis,length*(fan?.49:.12)).addScaledVector(across,-halfWidth);
        const right=point.clone().addScaledVector(axis,length*(fan?.56:.16)).addScaledVector(across,halfWidth);
        const color=greens[Math.floor(random()*greens.length)];
        for (const vertex of [begin,left,tip,begin,tip,right]) {
          leaves.push(vertex.x,vertex.y,vertex.z);
          colors.push(color.r,color.g,color.b);
        }
      }
    }
  }

  const barkGeometry=mergeGeometries(wood);
  for (const part of wood) part.dispose();
  const ribs=new T.Mesh(barkGeometry,trunk.material);
  ribs.name='Old oak drooping boughs';
  const foliage=new T.BufferGeometry();
  foliage.setAttribute('position',new T.Float32BufferAttribute(leaves,3));
  foliage.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  foliage.computeVertexNormals();
  const fringe=new T.Mesh(foliage,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78}));
  fringe.name='Willow drape and fan leaves';
  fringe.userData.seasonalFoliage=true;
  const details=new T.Group().add(ribs,fringe);
  details.traverse(object=>{
    if (object instanceof T.Mesh) object.castShadow=object.receiveShadow=true;
  });
  yard.add(details);
  return details;
}

export function courtyardGarden(ring          ,signal            ,onTreeReady         ,light                  ,start       ) {
  const group=new T.Group();
  const points=ring.map(s=>new T.Vector2(s.a.x,-s.a.z));
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const centerX=(Math.min(...xs)+Math.max(...xs))/2;
  const centerZ=-(Math.min(...ys)+Math.max(...ys))/2;
  const scale=Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))/21;
  const grain=groundGrain();
  const gravelGeometry=new T.ShapeGeometry(outline(new T.Shape(),points));
  const uv=gravelGeometry.getAttribute('uv');
  for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*1.65,uv.getY(i)*1.65);
  const gravel=new T.Mesh(gravelGeometry,new T.MeshStandardMaterial({
    color:'#c6b9a3',roughness:1,map:grain,bumpMap:grain,bumpScale:.022
  }));
  gravel.position.y=.012;
  gravel.rotation.x=-Math.PI/2;
  gravel.receiveShadow=true;
  group.add(gravel);
  const lawnPoints=points.map(point=>new T.Vector2(centerX+(point.x-centerX)*.90,-centerZ+(point.y+centerZ)*.90));
  const lawnGeometry=new T.ShapeGeometry(outline(new T.Shape(),lawnPoints));
  const lawnUV=lawnGeometry.getAttribute('uv');
  for (let i=0;i<lawnUV.count;i++) lawnUV.setXY(i,lawnUV.getX(i)*2.6,lawnUV.getY(i)*2.6);
  const turf=lawnTurf();
  const lawn=new T.Mesh(lawnGeometry,new T.MeshStandardMaterial({
    color:'#839154',roughness:.97,map:turf,bumpMap:turf,bumpScale:.007
  }));
  lawn.material.addEventListener('dispose',()=>turf.dispose());
  lawn.position.y=.019;
  lawn.rotation.x=-Math.PI/2;
  lawn.receiveShadow=true;
  const center={x:centerX,z:centerZ};
  const lawnArea=Math.abs(T.ShapeUtils.area(lawnPoints));
  const soilWidth=scale*1.72, soilDepth=scale*1.52;
  const grass=lawnGrass(lawnPoints,center,lawnArea,soilWidth,soilDepth);
  group.add(lawn,grass.group);
  const lawnRadius=Math.sqrt(lawnArea/Math.PI);
  const lawnCenter=new T.Vector2(centerX,-centerZ);
  const crownRadius=Math.min(...lawnPoints.map(point=>point.distanceTo(lawnCenter)));
  // Use the closest lawn edge so the snowfall stays inside the courtyard.
  const snowRadius=Math.min(...lawnPoints.map((point,i)=>{
    const edge=lawnPoints[(i+1)%lawnPoints.length].clone().sub(point);
    const toCenter=lawnCenter.clone().sub(point);
    const along=T.MathUtils.clamp(toCenter.dot(edge)/edge.lengthSq(),0,1);
    return toCenter.addScaledVector(edge,-along).length();
  }));
  const seasons=start?makeCourtyardSeasons(group,center,lawnRadius,snowRadius,start,
    lawn.material,gravel.material,grass.seasons,onTreeReady):null;

  const sky=new T.Mesh(new T.SphereGeometry(98,30,15),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{sunBearing:{value:light.bearing},skyDaylight:{value:light.daylight},sunWarmth:{value:light.warm}},
    vertexShader:`
      varying vec3 heading;
      void main(){heading=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
      varying vec3 heading;
      uniform vec3 sunBearing;
      uniform float skyDaylight;
      uniform float sunWarmth;
      float hash(vec2 p){
        vec3 v=fract(vec3(p.xyx)*.1031);
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float cloudNoise(vec2 p){
        vec2 tile=floor(p), f=fract(p);
        f=f*f*(3.0-2.0*f);
        return mix(mix(hash(tile),hash(tile+vec2(1.0,0.0)),f.x),
          mix(hash(tile+vec2(0.0,1.0)),hash(tile+1.0),f.x),f.y);
      }
      void main(){
        vec3 ray=normalize(heading);
        vec3 horizon=vec3(.83,.87,.92);
        vec3 zenith=vec3(.23,.43,.69);
        vec3 sky=mix(horizon,zenith,pow(clamp(ray.y,0.0,1.0),.62));
        vec2 clouds=ray.xz/max(ray.y+.23,.16)*vec2(3.3,5.4)+vec2(9.4,13.9);
        float volume=.62*cloudNoise(clouds)+.26*cloudNoise(clouds*2.08)+.12*cloudNoise(clouds*4.11);
        float highClouds=smoothstep(.49,.71,volume)*smoothstep(.04,.27,ray.y);
        sky=mix(sky,vec3(.94,.95,.96),highClouds*.62);
        float towardSun=max(0.0,dot(ray,sunBearing));
        float warmHaze=pow(towardSun,7.0)*(1.0-smoothstep(.08,.60,ray.y))*.45;
        sky=mix(sky,vec3(.98,.71,.49),warmHaze*sunWarmth);
        sky+=vec3(.59,.37,.17)*(pow(towardSun,36.0)*.24+pow(towardSun,880.0)*.43)*sunWarmth;
        vec3 night=mix(vec3(.032,.055,.11),vec3(.005,.013,.035),smoothstep(-.1,.72,ray.y));
        sky=mix(night,sky,skyDaylight);
        gl_FragColor=vec4(sky,1.0);
        #include <colorspace_fragment>
      }`
  }));
  sky.position.set(centerX,0,centerZ);
  sky.renderOrder=-1;
  group.add(sky);

  const soil=new T.Mesh(new T.CircleGeometry(1,44),new T.MeshStandardMaterial({
    color:'#766a52',roughness:1,map:grain,bumpMap:grain,bumpScale:.012
  }));
  soil.position.set(centerX,.024,centerZ);
  soil.scale.set(soilWidth,soilDepth,1);
  soil.rotation.x=-Math.PI/2;
  soil.receiveShadow=true;
  group.add(soil);

  void loadOak(signal).then(tree=>{
    if (!tree) return;
    const {canopyArea,canopyYaw}=tree.userData;
    const size=Math.sqrt(lawnArea*(start ? .86 : .70)/canopyArea);
    tree.scale.set(size,size*(start?1.15:1),size);
    tree.rotation.y=canopyYaw;
    tree.position.set(centerX,.014,centerZ);
    tree.traverse(object=>{
      if (!(object instanceof T.Mesh)) return;
      object.castShadow=true;
      object.receiveShadow=true;
    });
    group.add(tree);
    const details=start?dressOldOak(tree,group,center,crownRadius):undefined;
    seasons?.addTree(tree,details);
    onTreeReady();
  }).catch(error=>{
    if (!signal.aborted) console.warn('Courtyard oak could not be loaded',error);
  });
  gravel.material.addEventListener('dispose',()=>grain.dispose());
  return {group,updateSeason(position      ,now       ,camera          ) {
    grass.time.value=now/1000%6283.185;
    grass.updateDetail(camera);
    seasons?.update(position,now);
  }};
}

async function loadOak(signal            ) {
  const url=new URL('./garden/oak.glb',import.meta.url);
  const response=await fetch(url,{signal});
  if (!response.ok) throw new Error('Oak asset returned HTTP '+response.status);
  const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
  const bytes=await response.arrayBuffer();
  if (signal.aborted) return null;
  const {scene}=await new GLTFLoader().parseAsync(bytes,new URL('.',url).href);
  const textures=new Set           ();
  scene.traverse(object=>{
    if (!(object instanceof T.Mesh)) return;
    const material=object.material                          ;
    if (material.map && !textures.has(material.map)) {
      const map=material.map;
      textures.add(map);
      material.addEventListener('dispose',()=>map.dispose());
    }
  });
  if (!signal.aborted) return scene;
  scene.traverse(object=>{
    if (!(object instanceof T.Mesh)) return;
    object.geometry.dispose();
    object.material.dispose();
  });
  return null;
}
