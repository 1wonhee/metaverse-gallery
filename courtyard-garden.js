import * as T from 'three';
import {mergeGeometries} from './vendor/utils/BufferGeometryUtils.js';
import {onSurface,surfaceAxes} from './scene.js';
                                              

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

const sunTravel = new T.Vector2(8,6).normalize();

export function courtyardWindows(ring          ) {
  const windows=new T.Group();
  const frame=new T.MeshStandardMaterial({color:'#51514a',metalness:.22,roughness:.39});
  const stone=new T.MeshStandardMaterial({color:'#b6ad9d',roughness:.86});
  const glass=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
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
      void main(){
        vec3 view=normalize(cameraPosition-pointOnGlass);
        vec3 perpendicular=normalize(facing);
        float grazing=1.0-abs(dot(view,perpendicular));
        vec3 reflected=reflect(-view,perpendicular);
        float sky=smoothstep(-.12,.65,reflected.y);
        float horizon=1.0-smoothstep(.0,.36,abs(reflected.y-.12));
        float fresnel=.024+.24*pow(grazing,3.8);
        vec3 reflection=mix(vec3(.48,.46,.39),vec3(.61,.76,.86),sky);
        gl_FragColor=vec4(reflection,fresnel*(.66+.34*sky)+.032*horizon);
        #include <colorspace_fragment>
      }`
  });
  const daylight=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float sunlight;
      varying float sun;
      varying vec2 patch;
      void main(){
        patch=uv;
        sun=sunlight;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      varying float sun;
      varying vec2 patch;
      void main(){
        float feather=mix(.035,.18,patch.y);
        float edge=smoothstep(0.0,feather,patch.x)*(1.0-smoothstep(1.0-feather,1.0,patch.x));
        float falloff=smoothstep(0.0,.075,patch.y)*pow(1.0-patch.y,1.6);
        vec3 light=mix(vec3(.76,.85,.96),vec3(.98,.88,.70),sun);
        gl_FragColor=vec4(light,edge*falloff*mix(.09,.29,sun));
        #include <colorspace_fragment>
      }`
  });
  const frames                   =[],sills                   =[],panes                   =[],patches                   =[];
  for (const surface of ring) {
    const {tangent,normal,distance}=surfaceAxes(surface);
    const rotation=-Math.atan2(tangent.z,tangent.x);
    const toWorld=(geometry                 )=>geometry.rotateY(rotation).translate(surface.a.x,0,surface.a.z);
    const box=(width       ,height       ,depth       ,x       ,y       )=>
      toWorld(new T.BoxGeometry(width,height,depth).translate(x,y,0));
    const base=.134,top=.067,viewHeight=surface.height-base-top;
    const count=Math.max(1,Math.ceil(distance/2.15));
    const bay=distance/count;
    sills.push(box(distance+.015,base,surface.thickness+.07,distance/2,base/2));
    frames.push(box(distance+.012,top,surface.thickness,distance/2,surface.height-top/2));
    const incidence=Math.max(0,-normal.x*sunTravel.x-normal.z*sunTravel.y);
    const brightness=T.MathUtils.smoothstep(incidence,.06,.95);
    const reach=1.65+1.75*brightness;
    const skew=(tangent.x*sunTravel.x+tangent.z*sunTravel.y)*1.48*brightness;
    for (let i=0;i<count;i++) {
      frames.push(box(i===0 ? .046 : .056,viewHeight,.087,i*bay,base+viewHeight/2));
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
  const batches                                  =[[frames,frame],[sills,stone],[panes,glass],[patches,daylight]];
  for (const [parts,material] of batches) {
    const geometry=mergeGeometries(parts);
    for (const part of parts) part.dispose();
    const mesh=new T.Mesh(geometry,material);
    if (material===daylight) mesh.renderOrder=1;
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

export function courtyardGarden(ring          ,signal            ) {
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
  group.add(gravel);
  const lawnPoints=points.map(point=>new T.Vector2(centerX+(point.x-centerX)*.90,-centerZ+(point.y+centerZ)*.90));
  const lawnGeometry=new T.ShapeGeometry(outline(new T.Shape(),lawnPoints));
  const lawnUV=lawnGeometry.getAttribute('uv');
  for (let i=0;i<lawnUV.count;i++) lawnUV.setXY(i,lawnUV.getX(i)*2.6,lawnUV.getY(i)*2.6);
  const lawn=new T.Mesh(lawnGeometry,new T.MeshStandardMaterial({
    color:'#879157',roughness:1,map:grain,bumpMap:grain,bumpScale:.012
  }));
  lawn.position.y=.019;
  lawn.rotation.x=-Math.PI/2;
  group.add(lawn);

  const sky=new T.Mesh(new T.SphereGeometry(98,30,15),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 heading;
      void main(){heading=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
      varying vec3 heading;
      void main(){
        vec3 ray=normalize(heading);
        vec3 horizon=vec3(.78,.84,.87);
        vec3 zenith=vec3(.29,.50,.70);
        vec3 sky=mix(horizon,zenith,smoothstep(-.02,.82,ray.y));
        float cloud=sin(ray.x*8.0+ray.z*5.0)*.5+sin(ray.x*17.0-ray.y*12.0)*.22+sin(ray.z*27.0+ray.y*19.0)*.16;
        sky=mix(sky,vec3(.91,.92,.90),smoothstep(.35,.79,cloud)*smoothstep(.03,.27,ray.y)*.43);
        gl_FragColor=vec4(sky,1.0);
        #include <colorspace_fragment>
      }`
  }));
  sky.position.set(centerX,0,centerZ);
  sky.renderOrder=-1;
  group.add(sky);

  const sun=new T.DirectionalLight('#fff3d9',.37);
  sun.position.set(-8,19,-6);
  group.add(sun);
  const soil=new T.Mesh(new T.CircleGeometry(1,44),new T.MeshStandardMaterial({
    color:'#766a52',roughness:1,map:grain,bumpMap:grain,bumpScale:.012
  }));
  soil.position.set(centerX,.024,centerZ);
  soil.scale.set(scale*1.72,scale*1.52,1);
  soil.rotation.x=-Math.PI/2;
  group.add(soil);

  const shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
      varying vec2 st;
      void main(){
        vec2 p=st*2.0-1.0;
        float dist=length(p);
        float broken=sin(28.0*p.x+7.0*p.y)*sin(19.0*p.y-3.0*p.x)*.58
          +sin(52.0*p.x-13.0*p.y)*sin(37.0*p.y+5.0*p.x)*.42;
        float mask=(1.0-smoothstep(.16,.96,dist+.09*broken))*(.74+.26*broken);
        gl_FragColor=vec4(.17,.19,.12,.31*mask);
        #include <colorspace_fragment>
      }`
  }));
  shade.rotation.set(-Math.PI/2,0,.32);
  shade.scale.set(14.8*scale,12.8*scale,1);
  shade.position.set(centerX+1.55*scale,.028,centerZ+1.14*scale);
  group.add(shade);

  const lawnArea=Math.abs(T.ShapeUtils.area(lawnPoints));
  void loadOak(signal).then(tree=>{
    if (!tree) return;
    const {canopyArea,canopyYaw}=tree.userData;
    tree.scale.setScalar(Math.sqrt(lawnArea*.70/canopyArea));
    tree.rotation.y=canopyYaw;
    tree.position.set(centerX,.014,centerZ);
    group.add(tree);
  }).catch(error=>{
    if (!signal.aborted) console.warn('Courtyard oak could not be loaded',error);
  });
  gravel.material.addEventListener('dispose',()=>grain.dispose());
  return group;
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
