import * as T from 'three';
import {surfaceAxes} from './scene.js';
                                        

                                                              
const cameraPadding=.12;

export function cameraObstacle(surface        , panel      ) {
  const {tangent,normal}=surfaceAxes(surface);
  const halfDepth=surface.thickness/2+cameraPadding;
  return {
    origin:surface.a,tangent,normal,
    box:new T.Box3(new T.Vector3(panel.from-cameraPadding,panel.bottom-cameraPadding,-halfDepth),
      new T.Vector3(panel.to+cameraPadding,panel.top+cameraPadding,halfDepth))
  };
}

export function cameraSweep(obstacles                                    ) {
  const ray=new T.Ray(), hit=new T.Vector3();
  return (eye          ,offset          ) => {
    const length=offset.length();
    if (!length) return 1;
    let allowed=length;
    for (const {origin,tangent,normal,box} of obstacles) {
      const x=eye.x-origin.x, z=eye.z-origin.z;
      ray.origin.set(x*tangent.x+z*tangent.z,eye.y,x*normal.x+z*normal.z);
      ray.direction.set(offset.x*tangent.x+offset.z*tangent.z,offset.y,
        offset.x*normal.x+offset.z*normal.z).divideScalar(length);
      if (box.containsPoint(ray.origin)) return 0;
      if (ray.intersectBox(box,hit)) allowed=Math.min(allowed,ray.origin.distanceTo(hit));
    }
    return allowed/length;
  };
}

export function makeVisitorAvatar() {
  const group=new T.Group();
  const coat=new T.MeshStandardMaterial({color:0x4b6066,roughness:.9});
  const cuffs=new T.MeshStandardMaterial({color:0x3e5156,roughness:1});
  const trousers=new T.MeshStandardMaterial({color:0x343538,roughness:.94});
  const shoes=new T.MeshStandardMaterial({color:0x333239,roughness:.86});
  const sole=new T.MeshStandardMaterial({color:0xa79680,roughness:.88});
  const skin=new T.MeshStandardMaterial({color:0xe1b994,roughness:1});
  const beanie=new T.MeshStandardMaterial({color:0x9a5e46,roughness:.96});
  const faceInk=new T.MeshBasicMaterial({color:0x382d2a});

  function shape(parent        ,geometry                 ,material           ,
    x       ,y       ,z       ,sx=1,sy=1,sz=1) {
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.scale.set(sx,sy,sz);
    parent.add(mesh);
    return mesh;
  }
  const round=new T.SphereGeometry(1,24,16);
  const head=new T.Group();
  head.position.y=.755;
  group.add(head);
  shape(head,round,skin,0,0,-.018,.249,.237,.225);
  const cap=new T.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI*.53);
  shape(head,cap,beanie,0,.058,.007,.259,.229,.235);
  const cuff=new T.TorusGeometry(1,.067,7,28);
  const brim=shape(head,cuff,beanie,0,.052,.007,.247,.224,.33);
  brim.rotation.x=Math.PI/2;
  for (const side of [-1,1]) {
    shape(head,round,faceInk,side*.078,-.021,-.229,.020,.028,.012);
    shape(head,round,skin,side*.238,-.026,-.008,.034,.053,.032);
  }
  shape(head,round,faceInk,0,-.087,-.224,.025,.008,.010);
  shape(group,new T.CapsuleGeometry(.15,.13,6,16),coat,0,.345,.012,1.06,1,.80);
  shape(group,round,cuffs,0,.484,.111,.125,.081,.052);
  const legMesh=new T.CapsuleGeometry(.057,.11,4,12);
  const sleeve=new T.CapsuleGeometry(.054,.115,5,12);
  const limbs=[-1,1].map(side=>{
    const leg=new T.Group(), arm=new T.Group();
    leg.position.set(side*.078,.235,0);
    arm.position.set(side*.145,.446,0);
    arm.rotation.z=side*.16;
    shape(leg,legMesh,trousers,0,-.090,0);
    shape(leg,round,shoes,0,-.171,-.036,.079,.053,.112);
    shape(leg,round,sole,0,-.210,-.037,.081,.024,.113);
    shape(arm,sleeve,coat,0,-.089,0);
    shape(arm,round,skin,0,-.194,-.008,.041,.045,.041);
    group.add(leg,arm);
    return {side,leg,arm};
  });
  let stride=0, swing=0;
  return {
    group,
    step(dt       , distance       ) {
      stride+=distance*10;
      swing=T.MathUtils.damp(swing,dt>0?Math.min(.55,distance/dt*.23):0,12,dt);
      const pace=Math.sin(stride)*swing;
      head.position.y=.755+Math.abs(pace)*.038;
      head.rotation.z=pace*.09;
      for (const {side,leg,arm} of limbs) {
        leg.rotation.x=pace*side;
        arm.rotation.x=-pace*side*.68;
      }
    }
  };
}
