import * as T from 'three';
import {onSurface,surfaceAxes} from './scene.js';
                                              

function outline(shape       ,points            ) {
  shape.moveTo(points[0].x,points[0].y);
  for (const point of points.slice(1)) shape.lineTo(point.x,point.y);
  shape.closePath();
  return shape;
}

export function courtyardRoof(ring          ,width       ,depth       ,center      ) {
  const x=width/2,z=depth/2;
  const roof=outline(new T.Shape(),[[-x,-z],[-x,z],[x,z],[x,-z]].map(([x,z])=>new T.Vector2(x,z)));
  roof.holes.push(outline(new T.Path(),ring.map(({a})=>new T.Vector2(a.x-center.x,a.z-center.z))));
  return new T.ShapeGeometry(roof);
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
        gl_FragColor=vec4(tint,.055+reflection+.17*edge);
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
        gl_FragColor=vec4(.97,.91,.78,.25*edge*falloff*strength);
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

export function courtyardGarden(ring          ) {
  const group=new T.Group();
  const points=ring.map(s=>new T.Vector2(s.a.x,-s.a.z));
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const centerX=(Math.min(...xs)+Math.max(...xs))/2;
  const centerZ=-(Math.min(...ys)+Math.max(...ys))/2;
  const scale=Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))/21;
  const gravel=new T.Mesh(new T.ShapeGeometry(outline(new T.Shape(),points)),new T.MeshStandardMaterial({
    color:'#c6b9a3',roughness:1
  }));
  gravel.position.y=.012;
  gravel.rotation.x=-Math.PI/2;
  group.add(gravel);
  const landscape=new T.Group();
  landscape.position.set(centerX,0,centerZ);
  landscape.scale.setScalar(scale);
  group.add(landscape);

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

  const soil=new T.MeshStandardMaterial({color:'#625d46',roughness:1});
  const bark=new T.MeshStandardMaterial({color:'#695748',roughness:1});
  const leaf=new T.MeshStandardMaterial({color:'#ffffff',roughness:1});
  const grass=new T.MeshStandardMaterial({color:'#ffffff',roughness:1,side:T.DoubleSide});
  const stone=new T.MeshStandardMaterial({color:'#746e66',roughness:.96,flatShading:true});
  const sun=new T.DirectionalLight('#fff3d9',.31);
  sun.position.set(-8,19,-6);
  group.add(sun);
  let seed=591;
  const random=()=>{
    seed=(1664525*seed+1013904223)>>>0;
    return seed/4294967296;
  };
  const place=(mesh       ,x       ,y       ,z       ,sx       ,sy       ,sz       )=>{
    mesh.position.set(x,y,z);
    mesh.scale.set(sx,sy,sz);
    landscape.add(mesh);
  };
  const branchGeometry=new T.CylinderGeometry(.56,1,1,9);
  const up=new T.Vector3(0,1,0);
  const branch=(from          ,to          ,radius       )=>{
    const segment=new T.Mesh(branchGeometry,bark);
    const axis=to.clone().sub(from);
    segment.position.copy(from).lerp(to,.5);
    segment.scale.set(radius,axis.length(),radius);
    segment.quaternion.setFromUnitVectors(up,axis.normalize());
    landscape.add(segment);
  };
  const molds=[{x:-2.8,z:.75,size:1.05},{x:4.6,z:-3.6,size:.82},{x:4.4,z:4.3,size:.63}];
  const crowns=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),leaf,molds.length*7*14);
  const bladeGeometry=new T.BufferGeometry();
  bladeGeometry.setAttribute('position',new T.Float32BufferAttribute([
    -.065,0,0,.065,0,0,-.036,.45,.08,.052,.45,.08,.10,.92,.28
  ],3));
  bladeGeometry.setIndex([0,1,2,1,3,2,2,3,4]);
  bladeGeometry.computeVertexNormals();
  const grasses=new T.InstancedMesh(bladeGeometry,grass,molds.length*156);
  const transform=new T.Object3D();
  const leafColors=['#425448','#50664b','#69764f','#7c8059','#5e6e50'];
  const grassColors=['#616a4c','#828468','#969268','#515e4a'];
  let crownIndex=0,grassIndex=0;
  for (const {x,z,size} of molds) {
    const oval=new T.Mesh(new T.CircleGeometry(1,48),soil);
    oval.rotation.x=-Math.PI/2;
    place(oval,x,.025,z,3.05*size,2.08*size,1);
    const foot=new T.Vector3(x,.03,z);
    const fork=new T.Vector3(x-.26*size,2.55*size,z+.17*size);
    branch(foot,fork,.17*size);
    for (let arm=0;arm<7;arm++) {
      const angle=arm*2.4;
      const span=(.84+random()*.75)*size;
      const shoulder=fork.clone().add(new T.Vector3(Math.cos(angle)*span,(.3+random()*.65)*size,Math.sin(angle)*span));
      const tip=shoulder.clone().add(new T.Vector3(Math.cos(angle)*size*.75,(.45+random()*.68)*size,Math.sin(angle)*size*.73));
      branch(fork,shoulder,.079*size);
      branch(shoulder,tip,.043*size);
      for (let lobe=0;lobe<14;lobe++) {
        const theta=random()*Math.PI*2;
        const orbit=Math.sqrt(random())*.98*size;
        const radius=(.25+random()*.43)*size;
        transform.position.set(tip.x+Math.cos(theta)*orbit,tip.y+(random()-.52)*size,tip.z+Math.sin(theta)*orbit);
        transform.rotation.set(random(),theta,random()*.5);
        transform.scale.set(radius*1.18,radius*.64,radius);
        transform.updateMatrix();
        crowns.setMatrixAt(crownIndex,transform.matrix);
        crowns.setColorAt(crownIndex++,new T.Color(leafColors[Math.floor(random()*leafColors.length)]));
      }
    }
    for (let blade=0;blade<156;blade++) {
      const angle=random()*Math.PI*2;
      const radius=Math.sqrt(random())*.91*size;
      const height=(.16+random()*.48)*size;
      transform.position.set(x+Math.cos(angle)*radius*2.9,.026,z+Math.sin(angle)*radius*2);
      transform.rotation.set(0,random()*Math.PI*2,0);
      transform.scale.set(.38+random()*.4,height,height);
      transform.updateMatrix();
      grasses.setMatrixAt(grassIndex,transform.matrix);
      grasses.setColorAt(grassIndex++,new T.Color(grassColors[Math.floor(random()*grassColors.length)]));
    }
  }
  landscape.add(crowns,grasses);
  const rockGeometry=new T.IcosahedronGeometry(1,1);
  for (const [x,z,w,h,d] of [[-.45,-.7,1.02,.46,.72],[.65,-.27,.68,.31,.55],[-4.5,1.8,.53,.24,.38],[4.1,-4.9,.71,.33,.45]]) {
    const rock=new T.Mesh(rockGeometry,stone);
    rock.rotation.set(.15,x,.14);
    place(rock,x,h*.28,z,w,h,d);
  }
  return group;
}
