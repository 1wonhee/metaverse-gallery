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

function foliageMask(material           ,coverage               ,blend                   ) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.leafCoverage=coverage;
    shader.vertexShader='attribute float seasonalLeaf; varying float leafOrder;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n leafOrder=seasonalLeaf;');
    shader.fragmentShader='varying float leafOrder; uniform float leafCoverage;\n'+
      shader.fragmentShader.replace('#include <alphatest_fragment>',
        '#include <alphatest_fragment>\n if (leafOrder>leafCoverage) discard;');
    if (!blend) return;
    shader.uniforms.courtyardSeasons=blend;
    shader.fragmentShader='uniform vec4 courtyardSeasons;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float leafTone=dot(diffuseColor.rgb,vec3(.29,.57,.14));
      vec3 budColor=leafTone*vec3(.98,1.34,.51);
      vec3 rustColor=leafTone*mix(vec3(1.92,.31,.12),vec3(2.15,.87,.19),smoothstep(.12,.88,leafOrder));
      diffuseColor.rgb=mix(diffuseColor.rgb,budColor,courtyardSeasons.x*.85);
      diffuseColor.rgb=mix(diffuseColor.rgb,rustColor,courtyardSeasons.z*.96);
    `);
  };
}

function snowySurface(material                       ,snow               ,strength       ) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.seasonSnow=snow;
    shader.uniforms.snowCover={value:strength};
    shader.vertexShader='varying vec3 snowPoint; varying float snowFacing;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n snowPoint=(modelMatrix*vec4(transformed,1.0)).xyz;\n snowFacing=normalize(mat3(modelMatrix)*normal).y;');
    shader.fragmentShader='varying vec3 snowPoint; varying float snowFacing; uniform float seasonSnow,snowCover;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 flake=snowPoint*2.8;
        float drift=sin(flake.x+sin(flake.z*.62))*sin(flake.z+cos(flake.x*.49));
        float lift=smoothstep(.28,.82,snowFacing+drift*.16);
        float thin=smoothstep(.04,.64,seasonSnow+drift*.17);
        float pack=lift*thin*seasonSnow*snowCover;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.89,.94),pack);
      `);
  };
}

function groundLeaves(center      ,radius       ) {
  const shape=new T.Shape();
  shape.moveTo(0,0);shape.quadraticCurveTo(.10,.06,.02,.19);
  shape.quadraticCurveTo(-.08,.07,0,0);
  const leaf=new T.InstancedMesh(new T.ShapeGeometry(shape,4),
    new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1}),680);
  const stamp=new T.Object3D();
  const colors=['#7b3321','#a45e31','#ab4d26','#bd864a','#784737'].map(v=>new T.Color(v));
  for (let i=0;i<leaf.count;i++) {
    const angle=i*2.39996;
    const radiusAt=radius*(.24+.67*Math.sqrt((i*.618)%1));
    stamp.position.set(center.x+Math.cos(angle)*radiusAt,.027+(i%5)*.0006,center.z+Math.sin(angle)*radiusAt);
    stamp.rotation.set(-Math.PI/2,0,i*1.51);
    stamp.scale.setScalar(.46+(i%19)*.061);
    stamp.updateMatrix();
    leaf.setMatrixAt(i,stamp.matrix);
    leaf.setColorAt(i,colors[i%colors.length]);
  }
  leaf.computeBoundingSphere();
  leaf.receiveShadow=true;
  leaf.count=0;
  return leaf;
}

function blossomClusters(canopy       ,group        ) {
  const petals                   =[];
  for (let i=0;i<5;i++) {
    const petal=new T.BufferGeometry();
    petal.setAttribute('position',new T.Float32BufferAttribute([
      0,0,0, -.05,.067,.007, -.036,.132,.019, 0,.153,.025, .036,.132,.019, .05,.067,.007, 0,.08,-.019
    ],3));
    petal.setIndex([0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0]);
    petal.computeVertexNormals();
    petal.rotateZ(i*turn/5);
    petals.push(petal);
  }
  const flower=mergeGeometries(petals);
  for (const petal of petals) petal.dispose();
  const flowers=new T.InstancedMesh(flower,new T.MeshStandardMaterial({roughness:.83,side:T.DoubleSide}),660);
  const position=canopy.geometry.getAttribute('position');
  canopy.updateWorldMatrix(true,false);
  group.updateWorldMatrix(true,false);
  const stamp=new T.Object3D();
  const colors=['#f5d6dd','#ffe9eb','#f3bac7','#fff1df'].map(v=>new T.Color(v));
  for (let i=0;i<flowers.count;i++) {
    const at=((i*673+537)%Math.floor(position.count/6))*6;
    stamp.position.fromBufferAttribute(position,at);
    group.worldToLocal(canopy.localToWorld(stamp.position));
    stamp.rotation.set(i*.731,i*1.271,i*.133);
    stamp.scale.setScalar(.72+(i%17)*.061);
    stamp.updateMatrix();
    flowers.setMatrixAt(i,stamp.matrix);
    flowers.setColorAt(i,colors[i%colors.length]);
  }
  flowers.computeBoundingSphere();
  flowers.receiveShadow=true;
  flowers.count=0;
  return flowers;
}

export function makeCourtyardSeasons(group        ,center      ,radius       ,start      ,
  lawn                       ,gravel                       ,grass                ,onShadowChange         ) {
  const state={value:seasonsAt(start,center,start)};
  const cover={value:.46},snow={value:0};
  const fallen=groundLeaves(center,radius);
  const colors=['#9ba26b','#7b8f53','#927f54','#8d8b7a'].map(v=>new T.Color(v));
  const blend=new T.Color();
  let flowers                     =null;
  let lastX=Infinity,lastZ=Infinity,lastShadow=-1;
  group.add(fallen);
  snowySurface(lawn,snow,1);
  snowySurface(gravel,snow,.96);

  function apply() {
    const {x:spring,y:summer,z:autumn,w:winter}=state.value;
    cover.value=.46*spring+summer+.68*autumn;
    snow.value=winter;
    blend.setRGB(0,0,0);
    colors.forEach((color,i)=>{
      const amount=state.value.getComponent(i);
      blend.r+=color.r*amount;blend.g+=color.g*amount;blend.b+=color.b*amount;
    });
    lawn.color.copy(blend);
    (grass.material                          ).color.setRGB(1-winter*.17,1-winter*.13,1-winter*.06);
    grass.visible=winter<.79;
    fallen.count=Math.round(680*autumn);
    if (flowers) flowers.count=Math.round(660*spring);
    const shadow=Math.round(cover.value*7);
    if (shadow!==lastShadow) {lastShadow=shadow;onShadowChange();}
  }

  function addTree(tree        ) {
    tree.traverse(object=>{
      if (!(object instanceof T.Mesh)) return;
      const material=object.material                          ;
      if (!material.alphaTest) {
        snowySurface(material,snow,.86);
        return;
      }
      const position=object.geometry.getAttribute('position');
      const order=new Float32Array(position.count);
      for (let i=0;i<order.length;i+=6) {
        const hash=Math.imul(i/6+1,2654435761);
        order.fill((hash>>>0)/4294967296,i,i+6);
      }
      object.geometry.setAttribute('seasonalLeaf',new T.BufferAttribute(order,1));
      foliageMask(material,cover,state);
      const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:material.map,
        alphaTest:material.alphaTest,side:material.side});
      foliageMask(depth,cover);
      object.customDepthMaterial=depth;
      material.addEventListener('dispose',()=>depth.dispose());
      flowers=blossomClusters(object,group);
      group.add(flowers);
    });
    apply();
  }

  apply();
  return {
    update(position      ) {
      if (position.x===lastX&&position.z===lastZ) return;
      lastX=position.x;lastZ=position.z;
      state.value.copy(seasonsAt(position,center,start));
      apply();
    },
    addTree,
  };
}
