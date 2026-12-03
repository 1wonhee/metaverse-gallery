import * as T from 'three';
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

const metal=new T.Color('#494843');
const sill=new T.Color('#aaa294');

export function courtyardWindows(ring          ) {
  const windows=new T.Group();
  const frame=new T.MeshStandardMaterial({color:metal,metalness:.28,roughness:.47});
  const stone=new T.MeshStandardMaterial({color:sill,roughness:.89});
  const glass=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 pane;
      varying vec3 direction;
      varying vec3 facing;
      void main(){
        pane=uv;
        vec4 view=modelViewMatrix*vec4(position,1.0);
        direction=-view.xyz;
        facing=normalMatrix*normal;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 pane;
      varying vec3 direction;
      varying vec3 facing;
      void main(){
        float angle=1.0-abs(dot(normalize(direction),normalize(facing)));
        float edge=pow(angle,2.5);
        float reflection=smoothstep(.15,.95,pane.y)*(.025+.095*edge);
        vec3 tint=mix(vec3(.64,.76,.76),vec3(.88,.93,.93),smoothstep(.1,.85,pane.y));
        gl_FragColor=vec4(tint,.025+reflection+.13*edge);
        #include <colorspace_fragment>
      }`
  });
  const daylight=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{strength:{value:1}},
    vertexShader:`
      varying vec2 patch;
      void main(){patch=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
      uniform float strength;
      varying vec2 patch;
      void main(){
        float edge=smoothstep(0.0,.065,patch.x)*(1.0-smoothstep(.935,1.0,patch.x));
        float falloff=smoothstep(0.0,.06,patch.y)*pow(1.0-patch.y,1.6);
        gl_FragColor=vec4(.97,.91,.78,.17*edge*falloff*strength);
        #include <colorspace_fragment>
      }`
  });
  for (const surface of ring) {
    const {tangent,normal,distance}=surfaceAxes(surface);
    const wall=new T.Group();
    wall.position.set(surface.a.x,0,surface.a.z);
    wall.rotation.y=-Math.atan2(tangent.z,tangent.x);
    const box=(width       ,height       ,depth       ,x       ,y       ,material           )=>{
      const mesh=new T.Mesh(new T.BoxGeometry(width,height,depth),material);
      mesh.position.set(x,y,0);
      wall.add(mesh);
    };
    const base=.15,top=.08,viewHeight=surface.height-base-top;
    const count=Math.max(1,Math.ceil(distance/2.15));
    const bay=distance/count;
    box(distance+.015,base,surface.thickness+.07,distance/2,base/2,stone);
    box(distance+.012,top,surface.thickness,distance/2,surface.height-top/2,frame);
    for (let i=0;i<=count;i++) {
      box(i===0||i===count ? .036 : .058,viewHeight,.09,i*bay,base+viewHeight/2,frame);
      if (i===count) continue;
      const pane=new T.Mesh(new T.PlaneGeometry(bay,viewHeight),glass);
      pane.position.set((i+.5)*bay,base+viewHeight/2,0);
      wall.add(pane);
      const reach=2.3+Math.max(0,normal.x*.75-normal.z*.65);
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute([
        i*bay+.036,.003,-surface.thickness/2,(i+1)*bay-.036,.003,-surface.thickness/2,
        (i+1)*bay-.036+reach*.28,.003,-reach,i*bay+.036+reach*.28,.003,-reach
      ],3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
      geometry.setIndex([0,1,2,0,2,3]);
      const light=new T.Mesh(geometry,daylight);
      light.renderOrder=1;
      wall.add(light);
    }
    windows.add(wall);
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
