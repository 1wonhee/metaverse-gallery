import * as T from 'three';

export const VISITOR_MODEL_URL=new URL('./avatars/mini-simple-character.glb',import.meta.url).href;

function disposeModel(scene           ) {
  const geometries=new Set                  ();
  const materials=new Set            ();
  const textures=new Set           ();
  const skeletons=new Set            ();
  const bitmaps=new Set             ();
  scene.traverse(object=>{
    if (!(object instanceof T.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material)?object.material:[object.material]) materials.add(material);
    if (object instanceof T.SkinnedMesh) skeletons.add(object.skeleton);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof T.Texture) textures.add(value);
    material.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
  for (const texture of textures) {
    if (typeof texture.image?.close==='function') bitmaps.add(texture.image);
    texture.dispose();
  }
  for (const bitmap of bitmaps) bitmap.close();
}

export async function loadVisitorModel(url=VISITOR_MODEL_URL) {
  const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
  const {scene,animations}=await new GLTFLoader().loadAsync(url);
  const idleClip=animations.find(clip=>clip.name==='Idle');
  const walkClip=animations.find(clip=>clip.name==='Walk');
  scene.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(scene,true);
  const height=bounds.max.y-bounds.min.y;
  if (!idleClip || !walkClip || !Number.isFinite(height) || height<=0) {
    disposeModel(scene);
    throw new Error('Visitor model is missing geometry or animations.');
  }

  // The supplied model faces +Z. The gallery's visitor faces -Z.
  const center=bounds.getCenter(new T.Vector3());
  const group=new T.Group();
  group.rotation.y=Math.PI;
  group.scale.setScalar(1.06/height);
  scene.position.set(-center.x,-bounds.min.y,-center.z);
  group.add(scene);
  const mixer=new T.AnimationMixer(scene);
  const idle=mixer.clipAction(idleClip), walk=mixer.clipAction(walkClip);
  let playing=idle;
  idle.play();
  mixer.update(0);
  return {
    group,
    step(dt       ,distance       ) {
      const speed=dt>0?distance/dt:0;
      const next=speed>.07?walk:idle;
      if (next===walk) walk.setEffectiveTimeScale(T.MathUtils.clamp(speed/1.85,.65,1.32)*1.25);
      if (playing!==next) {
        next.reset().play();
        playing.crossFadeTo(next,.18,false);
        playing=next;
      }
      mixer.update(dt);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      group.removeFromParent();
      disposeModel(scene);
    }
  };
}
