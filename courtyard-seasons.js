import * as T from 'three';
import {mergeGeometries} from './vendor/utils/BufferGeometryUtils.js';
                                      

const turn=2*Math.PI;

export function seasonsAt(position      ,center      ,start      ) {
  const initial=Math.atan2(start.z-center.z,start.x-center.x);
  const bearing=Math.atan2(position.z-center.z,position.x-center.x);
  const phase=T.MathUtils.euclideanModulo(bearing-initial,turn)*4/turn;
  const season=Math.floor(phase)%4;
  const mix=T.MathUtils.smoothstep(phase-Math.floor(phase),.68,1);
  const blend=new T.Vector4(0,0,0,0);
  blend.setComponent(season,1-mix);
  blend.setComponent((season+1)%4,mix);
  return blend;
}

function foliageMask(material           ,coverage               ,blend                   ,gold=false) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.leafCoverage=coverage;
    shader.vertexShader='attribute float seasonalLeaf; varying float leafOrder;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n leafOrder=seasonalLeaf;');
    shader.fragmentShader='varying float leafOrder; uniform float leafCoverage;\n'+
      shader.fragmentShader.replace('#include <alphatest_fragment>',
        '#include <alphatest_fragment>\n if (leafOrder>leafCoverage) discard;');
    if (!blend) return;
    shader.uniforms.courtyardSeasons=blend;
    shader.uniforms.goldenLeaves={value:Number(gold)};
    shader.fragmentShader='uniform vec4 courtyardSeasons; uniform float goldenLeaves;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float leafTone=dot(diffuseColor.rgb,vec3(.29,.57,.14));
      vec3 budColor=leafTone*vec3(.98,1.34,.51);
      vec3 rustColor=leafTone*mix(vec3(1.92,.31,.12),vec3(2.15,.87,.19),smoothstep(.12,.88,leafOrder));
      vec3 goldColor=leafTone*mix(vec3(3.3,1.74,.20),vec3(4.25,2.65,.32),smoothstep(.07,.71,leafOrder));
      rustColor=mix(rustColor,goldColor,goldenLeaves);
      diffuseColor.rgb=mix(diffuseColor.rgb,budColor,courtyardSeasons.x*.85);
      diffuseColor.rgb=mix(diffuseColor.rgb,rustColor,courtyardSeasons.z*.96);
    `);
  };
}

function snowySurface(material                       ,snow               ,strength       ,groundFade=0) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.seasonSnow=snow;
    shader.uniforms.snowCover={value:strength};
    shader.uniforms.snowGroundFade={value:groundFade};
    shader.vertexShader='varying vec3 snowPoint; varying float snowFacing;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n snowPoint=(modelMatrix*vec4(transformed,1.0)).xyz;\n snowFacing=normalize(mat3(modelMatrix)*normal).y;');
    shader.fragmentShader='varying vec3 snowPoint; varying float snowFacing; uniform float seasonSnow,snowCover,snowGroundFade;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 flake=snowPoint*2.8;
        float drift=sin(flake.x+sin(flake.z*.62))*sin(flake.z+cos(flake.x*.49));
        float lift=smoothstep(.28,.82,snowFacing+drift*.16);
        float thin=smoothstep(.04,.64,seasonSnow+drift*.17);
        float aboveBase=mix(1.0,mix(.20,1.0,smoothstep(.12,1.0,snowPoint.y)),snowGroundFade);
        float pack=lift*thin*seasonSnow*snowCover*aboveBase;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.89,.94),pack);
      `);
  };
}

const springColors=['#f9d8e3','#ffe9ed','#eb9fb6','#fff3e9','#f3bdcd'];
const autumnColors=['#772721','#a23823','#ce5d2f','#cf853b','#8a4228','#b35425','#c29a3c','#d2a544'];

function seededRandom(seed       ) {
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function leafShape() {
  const shape=new T.Shape();
  shape.moveTo(0,-.11);
  shape.lineTo(.016,-.055);shape.lineTo(.043,-.042);shape.lineTo(.036,-.018);
  shape.lineTo(.071,.009);shape.lineTo(.049,.027);shape.lineTo(.055,.05);
  shape.lineTo(.027,.066);shape.lineTo(0,.105);
  shape.lineTo(-.026,.066);shape.lineTo(-.056,.048);shape.lineTo(-.048,.024);
  shape.lineTo(-.068,.008);shape.lineTo(-.036,-.021);shape.lineTo(-.046,-.043);
  shape.lineTo(-.012,-.056);shape.closePath();
  const geometry=new T.ShapeGeometry(shape);
  const positions=geometry.getAttribute('position');
  for (let i=0;i<positions.count;i++) positions.setZ(i,.023-Math.abs(positions.getX(i))*.56);
  geometry.computeVertexNormals();
  return geometry;
}

function petalShape() {
  const petal=new T.BufferGeometry();
  petal.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -.05,.067,.007, -.036,.132,.019, -.012,.149,.025, 0,.139,.025,
    .012,.149,.025, .036,.132,.019, .05,.067,.007, 0,.08,-.019
  ],3));
  petal.setIndex([0,8,1,1,8,2,2,8,3,3,8,4,4,8,5,5,8,6,6,8,7,7,8,0]);
  petal.computeVertexNormals();
  return petal;
}

function seasonInstances(geometry                 ,colors         ,capacity       ) {
  const mesh=new T.InstancedMesh(geometry,
    new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.91}),capacity);
  const palette=colors.map(color=>new T.Color(color));
  for (let i=0;i<capacity;i++) mesh.setColorAt(i,palette[i%palette.length]);
  mesh.receiveShadow=true;
  return mesh;
}

function groundLeaves(center      ,radius       ) {
  const leaf=seasonInstances(leafShape(),autumnColors,2300);
  const stamp=new T.Object3D();
  const random=seededRandom(185);
  const drifts=Array.from({length:10},(_,i)=>({
    angle:i*2.39996, distance:.29+random()*.48, spread:.10+random()*.11
  }));
  for (let i=0;i<leaf.count;i++) {
    const drift=drifts[i%drifts.length];
    const clustered=i%5!==0;
    const angle=clustered?drift.angle+(random()-.5)*.78:random()*turn;
    const distance=clustered?drift.distance+(random()+random()-1)*drift.spread:Math.sqrt(random())*.97;
    const radiusAt=radius*distance;
    stamp.position.set(center.x+Math.cos(angle)*radiusAt,.027+random()*.016,center.z+Math.sin(angle)*radiusAt);
    stamp.rotation.set(-Math.PI/2+(random()-.5)*.34,0,random()*turn);
    stamp.scale.setScalar(.69+random()*1.05);
    stamp.updateMatrix();
    leaf.setMatrixAt(i,stamp.matrix);
  }
  leaf.computeBoundingSphere();
  leaf.count=0;
  return leaf;
}

function canopyPoints(canopy       ,group        ) {
  const position=canopy.geometry.getAttribute('position');
  canopy.updateWorldMatrix(true,false);
  group.updateWorldMatrix(true,false);
  const points            =[];
  for (let i=0;i<position.count;i+=6) {
    const point=new T.Vector3().fromBufferAttribute(position,i);
    points.push(group.worldToLocal(canopy.localToWorld(point)));
  }
  return points;
}

function blossomClusters(anchors            ,capacity       ) {
  const petals                   =[];
  for (let i=0;i<5;i++) {
    const petal=petalShape().rotateZ(i*turn/5);
    petal.setIndex([0,8,1,1,8,3,3,8,5,5,8,7,7,8,0]);
    petals.push(petal);
  }
  const flower=mergeGeometries(petals);
  for (const petal of petals) petal.dispose();
  const flowers=seasonInstances(flower,springColors,capacity);
  const stamp=new T.Object3D();
  const random=seededRandom(752);
  for (let i=0;i<capacity;i++) {
    const anchor=anchors[(Math.floor(i/2)*673+537)%anchors.length];
    stamp.position.copy(anchor);
    stamp.position.x+=(random()-.5)*.45;
    stamp.position.y+=(random()-.5)*.42;
    stamp.position.z+=(random()-.5)*.45;
    stamp.rotation.set(random()*turn,random()*turn,random()*turn);
    stamp.scale.setScalar(.83+random()*1.18);
    stamp.updateMatrix();
    flowers.setMatrixAt(i,stamp.matrix);
  }
  flowers.computeBoundingSphere();
  flowers.count=0;
  return flowers;
}

function windfall(anchors            ,center      ,radius       ,spring        ) {
  const random=seededRandom(spring?377:841);
  const capacity=spring?190:160;
  const mesh=seasonInstances(spring?petalShape().translate(0,-.075,0):leafShape(),
    spring?springColors:autumnColors,capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.count=0;
  const sources=anchors.filter(anchor=>anchor.y>1.35);
  const flakes=Array.from({length:capacity},()=>({
    origin:(sources.length?sources:anchors)[Math.floor(random()*(sources.length||anchors.length))],
    offset:random(), period:(spring?4.8:3.9)+random()*4.2,
    sway:.24+random()*.46, drift:.6+random()*1.34,
    heading:random()*turn, size:(spring?.54:.80)+random()*(spring?.63:.82)
  }));
  const stamp=new T.Object3D();
  let time=0;
  let nextUpdate=-1;
  return {
    mesh,
    update(amount       ,dt       ) {
      const count=Math.ceil(capacity*amount);
      if (!count) {mesh.count=0;nextUpdate=-1;return;}
      time+=dt;
      if (time+.001<nextUpdate && mesh.count===count) return;
      nextUpdate=time+1/30;
      mesh.count=count;
      for (let i=0;i<count;i++) {
        const {origin,offset,period,sway,drift,heading,size}=flakes[i];
        const progress=(time/period+offset)%1;
        const flutter=Math.sin(progress*turn*2+heading);
        const x=origin.x-center.x+progress*drift+flutter*sway;
        const z=origin.z-center.z+progress*drift*.44+Math.cos(progress*turn*1.5+heading)*sway;
        const within=Math.min(1,radius*.965/Math.max(.001,Math.hypot(x,z)));
        stamp.position.set(center.x+x*within,T.MathUtils.lerp(origin.y,.047,progress),center.z+z*within);
        stamp.rotation.set(heading+progress*turn*1.8,flutter*.95,heading-progress*turn);
        const envelope=T.MathUtils.smoothstep(progress,0,.09)*(1-T.MathUtils.smoothstep(progress,.88,1));
        stamp.scale.setScalar(size*envelope*T.MathUtils.clamp((capacity*amount-i)/7,0,1));
        stamp.updateMatrix();
        mesh.setMatrixAt(i,stamp.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

function snowfall(center      ,radius       ) {
  const random=seededRandom(681);
  const count=Math.round(T.MathUtils.clamp(radius*radius*3.2,120,1100));
  const height=T.MathUtils.clamp(radius*.72,5,12);
  const drift=Math.min(.34,radius*.12);
  const positions=new Float32Array(count*3);
  const traits=new Float32Array(count*3);
  for (let i=0;i<count;i++) {
    const angle=random()*turn;
    const distance=Math.sqrt(random())*(radius-drift);
    positions[i*3]=Math.cos(angle)*distance;
    positions[i*3+2]=Math.sin(angle)*distance;
    traits.set([random(),.43+random()*.52,.55+random()*.92],i*3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('snowTraits',new T.BufferAttribute(traits,3));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,height*.5,0),Math.hypot(radius,height*.5)+.1);
  const material=new T.PointsMaterial({color:'#f6f9ff',size:.125,transparent:true,depthWrite:false});
  const elapsed={value:0},strength={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.snowTime=elapsed;
    shader.uniforms.snowHeight={value:height};
    shader.uniforms.snowDrift={value:drift};
    shader.uniforms.snowStrength=strength;
    shader.vertexShader=`
      attribute vec3 snowTraits;
      uniform float snowTime,snowHeight,snowDrift;
      varying float snowVisibility,snowSpin,snowDetail;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float travel=fract(snowTraits.x+snowTime*snowTraits.y/snowHeight);
      float sway=snowTime*.63+snowTraits.x*6.283185;
      transformed.xz+=vec2(sin(sway),cos(sway*.84))*snowDrift*.70;
      transformed.y=.04+(1.0-travel)*snowHeight;
      snowVisibility=smoothstep(0.0,.12,travel)*(1.0-smoothstep(.83,1.0,travel));
      snowSpin=snowTraits.x*6.283185+snowTime*(.24+snowTraits.y*.30);
    `).replace('gl_PointSize = size;', 'gl_PointSize = size * snowTraits.z;')
      .replace('#include <logdepthbuf_vertex>',`
        gl_PointSize=min(gl_PointSize,20.0);
        snowDetail=smoothstep(5.0,12.0,gl_PointSize);
        #include <logdepthbuf_vertex>
      `);
    shader.fragmentShader=`
      uniform float snowStrength;
      varying float snowVisibility,snowSpin,snowDetail;
      float snowStroke(vec2 point,vec2 start,vec2 end) {
        vec2 segment=end-start;
        float along=clamp(dot(point-start,segment)/dot(segment,segment),0.0,1.0);
        return length(point-start-along*segment);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 pixel=gl_PointCoord-vec2(.5);
      float radius=length(pixel);
      float edge=1.0-smoothstep(.12,.50,radius);
      if (snowDetail>0.0) {
        // Fold a full turn into one symmetric arm to draw six identical branches.
        float angle=atan(pixel.y,pixel.x==0.0 ? .000001 : pixel.x);
        float wedge=mod(angle+snowSpin+.523599,1.047198)-.523599;
        vec2 arm=radius*vec2(cos(wedge),abs(sin(wedge)));
        float stem=snowStroke(arm,vec2(0.0),vec2(.425,0.0));
        float branch=snowStroke(arm,vec2(.24,0.0),vec2(.33,.11));
        float crystal=1.0-smoothstep(.018,.068,min(stem,branch));
        edge=mix(edge,max(crystal,edge*.23),snowDetail);
      }
      diffuseColor.a *= edge*snowVisibility*snowStrength*.94;
    `);
  };
  const mesh=new T.Points(geometry,material);
  mesh.name='Winter snowfall';
  mesh.position.set(center.x,0,center.z);
  mesh.visible=false;
  return {mesh,update(winter       ,dt       ) {
    mesh.visible=winter>0;
    strength.value=winter;
    if (mesh.visible) elapsed.value+=dt;
  }};
}

export function makeCourtyardSeasons(group        ,center      ,radius       ,snowRadius       ,start      ,
  lawn                       ,gravel                       ,grassSeasons                  ,onShadowChange         ) {
  const state={value:seasonsAt(start,center,start)};
  const cover={value:.34},snow={value:0};
  const fallen=groundLeaves(center,radius);
  const fallingSnow=snowfall(center,snowRadius);
  const groundCapacity=fallen.instanceMatrix.count;
  const flowerCapacity=3000;
  const colors=['#9ba26b','#7b8f53','#927f54','#8d8b7a'].map(v=>new T.Color(v));
  const blend=new T.Color();
  let flowers                     =null;
  let springFall                                      ;
  let autumnFall                                      ;
  let previousTime                 ;
  let lastX=Infinity,lastZ=Infinity,lastShadow=-1,lastShadowUpdate=-Infinity;
  group.add(fallen,fallingSnow.mesh);
  snowySurface(lawn,snow,1);
  snowySurface(gravel,snow,.96);

  function apply() {
    const {x:spring,y:summer,z:autumn,w:winter}=state.value;
    cover.value=.34*spring+summer+.68*autumn;
    snow.value=winter;
    blend.setRGB(0,0,0);
    colors.forEach((color,i)=>{
      const amount=state.value.getComponent(i);
      blend.r+=color.r*amount;blend.g+=color.g*amount;blend.b+=color.b*amount;
    });
    lawn.color.copy(blend);
    grassSeasons.value.copy(state.value);
    fallen.count=Math.round(groundCapacity*autumn);
    if (flowers) flowers.count=Math.round(flowerCapacity*spring);
    fallen.visible=fallen.count>0;
    if (flowers) flowers.visible=flowers.count>0;
  }

  function addTree(tree        ,details         ) {
    const anchors            =[];
    const prepare=(object           )=>{
      if (!(object instanceof T.Mesh)) return;
      const material=object.material                          ;
      const fringe=!!object.userData.seasonalFoliage;
      if (!material.alphaTest && !fringe) {
        snowySurface(material,snow,.60,1);
        return;
      }
      const position=object.geometry.getAttribute('position');
      const order=new Float32Array(position.count);
      for (let i=0;i<order.length;i+=6) {
        const hash=Math.imul(i/6+1,2654435761);
        order.fill((hash>>>0)/4294967296,i,i+6);
      }
      object.geometry.setAttribute('seasonalLeaf',new T.BufferAttribute(order,1));
      foliageMask(material,cover,state,fringe);
      const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:material.map,
        alphaTest:material.alphaTest,side:material.side});
      foliageMask(depth,cover);
      object.customDepthMaterial=depth;
      material.addEventListener('dispose',()=>depth.dispose());
      anchors.push(...canopyPoints(object,group));
    };
    tree.traverse(prepare);
    details?.traverse(prepare);
    if (anchors.length) {
      flowers=blossomClusters(anchors,flowerCapacity);
      springFall=windfall(anchors,center,radius,true);
      autumnFall=windfall(anchors,center,radius,false);
      group.add(flowers,springFall.mesh,autumnFall.mesh);
    }
    apply();
  }

  apply();
  return {
    update(position      ,now       ) {
      if (position.x!==lastX||position.z!==lastZ) {
        lastX=position.x;lastZ=position.z;
        state.value.copy(seasonsAt(position,center,start));
        apply();
      }
      const shadow=Math.round(cover.value*7);
      if (shadow!==lastShadow && now-lastShadowUpdate>=200) {
        lastShadow=shadow;
        lastShadowUpdate=now;
        onShadowChange();
      }
      const dt=T.MathUtils.clamp((now-(previousTime??now))/1000,0,.05);
      previousTime=now;
      springFall?.update(state.value.x,dt);
      autumnFall?.update(state.value.z,dt);
      fallingSnow.update(state.value.w,dt);
    },
    addTree,
  };
}
