                                             
                                                                                    
export const wallTextAlignments = ['left','center','right','justify']         ;
export const MAX_WALL_INTRO_LENGTH = 440;
export const wallTextDefaults = {titleSize:100,bodySize:100,x:50,y:56,align:'left'}         ;
                             
                                                                                                   
  
                       
             
                             
           
           
                 
                    
                      
                                                           
  
                   
             
                  
                
                 
                      
                     
                      
  
                         
             
                
                    
               
                 
                 
                
                 
                   
  
                                                       
export const MAX_SOUNDTRACK_TRACKS = 20;
export const MAX_SOUNDTRACK_BYTES = 20_000_000;
                     
                   
             
                
                      
                      
                  
                          
                                 
                                        
               
                 
                  
                    
                    
                 
                      
                            
                           
    
                                 
  

export const LOCAL_ID = 'exhibition';
export const id = () => crypto.randomUUID();
export const EYE_HEIGHT = 1.58;
export const CLEARANCE = 1.85;
export const DEFAULT_COURTYARD_TIME = 15*60+30;

export const roundCourtyardSections=['west','north','east','south'];
export const roundGalleryWalls=roundCourtyardSections.flatMap(side=>[
  'intro-court-'+side,...Array.from({length:7},(_,index)=>'ring-court-'+side+'-'+(index+1))
]);
export const roundCourtyardGlass=Array.from({length:48},(_,index)=>'ring-garden-'+(index+1));

function closedWallRing(scene      ,ids         ) {
  const byId=new Map(scene.surfaces.map(surface=>[surface.id,surface]));
  const ring=ids.map(id=>byId.get(id));
  if (ring.some((side,index)=>!side || side.kind!=='wall' ||
    side.b.x!==ring[(index+1)%ids.length]?.a.x || side.b.z!==ring[(index+1)%ids.length]?.a.z)) return null;
  return ring             ;
}

export function courtyardGlazing(scene      ) {
  const ring=scene.surfaces.some(surface=>surface.id===roundCourtyardGlass[0])?roundCourtyardGlass:
    ['north','east','south','west'].flatMap(side=>['corner-garden-'+side,'garden-'+side]);
  const surfaces=closedWallRing(scene,ring);
  return surfaces?.every(surface=>!surface.openings.length)?surfaces:null;
}

export function roundGalleryBoundary(scene      ) {
  return closedWallRing(scene,roundGalleryWalls);
}
export const exhibitionIntroduction={
  title:'《사라지는 것들》',
  subtitle:'Things That Disappear',
  artists:'참여 작가 · 박유리 · 이원희 · 김효은 · 장원준',
  paragraphs:[
    '우리는 매일 무언가를 떠나보내며 살아갑니다. 계절의 끝자락에서 지는 잎사귀, 쓰임이 다해 골목 한쪽에 버려진 사물, 졸업과 이사 앞에서 서서히 멀어지는 일상의 풍경, 그리고 찰나를 남기고 흩어지는 시간과 관계까지. ‘사라짐’은 거창한 사건이 아니라, 우리가 미처 붙잡지 못한 평범한 오늘의 얼굴을 하고 있습니다.',
    '이번 사진전 《사라지는 것들》은 네 명의 작가가 각자의 시선으로 마주한 소멸의 순간들을 한자리에 모은 기록입니다. 어떤 시선은 저무는 계절과 빛바랜 아날로그 골목을, 어떤 시선은 도시의 틈새에서 침묵하는 사물들을, 또 어떤 시선은 사랑하는 이들의 뒷모습과 떠나감의 궤적 끝에 남는 온기를 비춥니다.',
    '현실에서는 언젠가 흐려지고 사라질 장면들이지만, 시간과 공간의 제약이 없는 이곳 메타버스 갤러리에서만큼은 오래도록 멈춰 서서 바라볼 수 있기를 바랍니다. 네 개의 방을 천천히 걸으며, 당신의 기억 속에서 조용히 사라져 가던 무언가와 다시 마주하는 시간이 되길 기대합니다.'
  ],
  coda:'Everything eventually fades—seasons, objects, places, and the days we once took for granted. Yet here, inside this virtual gallery, fifty-six fleeting moments remain.'
};

export function exhibitionWallCopy(scene      ) {
  if (['사라지는 것들',exhibitionIntroduction.title].includes(scene.title.trim())) return exhibitionIntroduction;
  const description=scene.description.trim();
  return description ? {title:scene.title,subtitle:'',artists:'',paragraphs:description.replace(/\r\n?/g,'\n').split(/\n[\t ]*\n/),coda:''} : null;
}

export function reusableExhibition(reference      )       {
  const layout=addExhibitionVestibule(reference);
  return {...layout,title:'새 전시',description:'',artworks:[],placements:[],soundtrack:[],
    surfaces:layout.surfaces.map(({intro,...surface})=>surface)};
}

const vestibuleWalls=['exhibition-vestibule-1','exhibition-vestibule-2','exhibition-vestibule-3'];
const vestibuleDoor='exhibition-vestibule-door';
const entranceWall='intro-court-west';

export function addExhibitionVestibule(scene      )       {
  if (scene.exhibitionEntry || !['사라지는 것들','《사라지는 것들》'].includes(scene.title.trim())) return scene;
  const boundary=roundGalleryBoundary(scene);
  const wall=boundary?.find(surface=>surface.id===entranceWall);
  if (!wall || wall.openings.length || length(wall)<3.7 ||
    scene.surfaces.some(surface=>vestibuleWalls.includes(surface.id)) ||
    scene.placements.some(placement=>placement.surfaceId===wall.id)) return scene;
  const distance=length(wall);
  const across=onSurface(wall,0,-4.2);
  const back=onSurface(wall,distance,-4.2);
  const door={id:vestibuleDoor,offset:1.04,width:1.54,height:Math.min(wall.height,2.42)};
  if (door.height<CLEARANCE) return scene;
  const portal        ={...wall,openings:[door],...(wall.intro?{
    intro:{...wall.intro,style:{...wallTextDefaults,...wall.intro.style,x:93}}
  }:{})};
  const walls=[{a:wall.a,b:across},{a:across,b:back},{a:back,b:wall.b}].map((side,index)        =>({
    ...side,id:vestibuleWalls[index],kind:'wall',height:wall.height,thickness:wall.thickness,openings:[]
  }));
  const entry=onSurface(wall,1.73,-2.65);
  const threshold=onSurface(wall,door.offset+.24);
  const spawn={...entry,yaw:Math.atan2(threshold.x-entry.x,entry.z-threshold.z)*180/Math.PI};
  const surfaces=[...scene.surfaces.map(surface=>surface.id===wall.id ? portal : surface),...walls];
  if (collides(spawn,surfaces) || surfaces.length>180) return scene;
  return {...scene,exhibitionEntry:{seasonStart:{x:scene.spawn.x,z:scene.spawn.z}},spawn,surfaces};
}

export function exhibitionVestibule(scene      ) {
  const layout=addExhibitionVestibule(scene);
  if (!layout.exhibitionEntry) return null;
  const portal=layout.surfaces.find(wall=>wall.id===entranceWall);
  const door=portal?.openings.find(opening=>opening.id===vestibuleDoor);
  const walls=vestibuleWalls.map(id=>layout.surfaces.find(wall=>wall.id===id));
  if (!portal || !door || walls.some(wall=>!wall)) return null;
  const [left,rear]=walls             ;
  const outline=[portal.a,left.b,rear.b,portal.b];
  const seasonStart=layout.exhibitionEntry.seasonStart;
  return {portal,door,outline,layout,seasonStart};
}

export const BODY_RADIUS = 0.23;
export const length = (surface         ) =>
  Math.hypot(surface.b.x - surface.a.x, surface.b.z - surface.a.z);

export function surfaceAxes(surface         ) {
  const distance = length(surface);
  const x = (surface.b.x - surface.a.x) / distance;
  const z = (surface.b.z - surface.a.z) / distance;
  return { distance, tangent: { x, z }, normal: { x: -z, z: x } };
}

export function onSurface(surface         , offset        , depth = 0)        {
  const { tangent, normal } = surfaceAxes(surface);
  return {
    x: surface.a.x + tangent.x * offset + normal.x * depth,
    z: surface.a.z + tangent.z * offset + normal.z * depth
  };
}

export function wallParts(surface         , clearance = 0) {
  const span = length(surface);
  let cursor = 0;
  const parts                                                              = [];
  const openings = [...surface.openings].sort((a, b) => a.offset - b.offset);
  for (const opening of openings) {
    if (opening.height < clearance) continue;
    const start = opening.offset - opening.width / 2;
    const end = opening.offset + opening.width / 2;
    if (start > cursor) parts.push({ from: cursor, to: start, bottom: 0, top: surface.height });
    if (!clearance && opening.height < surface.height) {
      parts.push({ from: start, to: end, bottom: opening.height, top: surface.height });
    }
    cursor = Math.max(cursor, end);
  }
  if (cursor < span) parts.push({ from: cursor, to: span, bottom: 0, top: surface.height });
  return parts;
}

export function collides(point       , surfaces           , radius = BODY_RADIUS) {
  for (const surface of surfaces) {
    const { tangent, normal } = surfaceAxes(surface);
    const dx = point.x - surface.a.x;
    const dz = point.z - surface.a.z;
    const offset = dx * tangent.x + dz * tangent.z;
    const depth = Math.max(0, Math.abs(dx * normal.x + dz * normal.z) - surface.thickness / 2);
    for (const part of wallParts(surface, CLEARANCE)) {
      const lateral = Math.max(part.from - offset, 0, offset - part.to);
      if (Math.hypot(depth, lateral) < radius) return true;
    }
  }
  return false;
}

export function walk(origin       , delta       , surfaces           , bounds                                ) {
  const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.z) / (BODY_RADIUS / 2)));
  let point = { ...origin };
  const allowed = (p       ) => p.x > bounds.minX && p.x < bounds.maxX &&
    p.z > bounds.minZ && p.z < bounds.maxZ && !collides(p, surfaces);
  for (let i = 0; i < steps; i++) {
    const alongX = { x: point.x + delta.x / steps, z: point.z };
    if (allowed(alongX)) point = alongX;
    const alongZ = { x: point.x, z: point.z + delta.z / steps };
    if (allowed(alongZ)) point = alongZ;
  }
  return point;
}

export function sceneBounds(scene       , margin = 1.5) {
  const points = [scene.spawn, ...scene.surfaces.flatMap(({ a, b }) => [a, b])];
  return {
    minX: Math.min(-2, ...points.map(p => p.x)) - margin,
    maxX: Math.max(2, ...points.map(p => p.x)) + margin,
    minZ: Math.min(-2, ...points.map(p => p.z)) - margin,
    maxZ: Math.max(2, ...points.map(p => p.z)) + margin
  };
}

export function artworkFrameMargin(width       ,height       ) {
  return .013+Math.min(.002,width*.08,height*.08);
}

export function placementError(placement           , surface         , art     ) {
  const halfW = placement.width / 2 + (placement.frame ? 0.028 : 0);
  const halfH = placement.width * art.pixelHeight / art.pixelWidth / 2 + (placement.frame ? 0.028 : 0);
  const left = placement.offset - halfW;
  const right = placement.offset + halfW;
  const low = placement.height - halfH - (placement.caption ? 0.14 : 0);
  const high = placement.height + halfH;
  if (left < -0.0001 || right > length(surface) + 0.0001 || low < 0 || high > surface.height) {
    return '작품 또는 캡션이 설치면을 벗어납니다.';
  }
  if (surface.openings.some(o =>
    left < o.offset + o.width / 2 && right > o.offset - o.width / 2 && low < o.height)) {
    return '작품 또는 캡션이 출입구와 겹칩니다.';
  }
  return '';
}

const finite = (value         , min        , max        )                  =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const str = (value         , max        )                  => typeof value === 'string' && value.length <= max;
export const validId = (value         )                  =>
  typeof value === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(value);
const validPoint = (value       ) => value && finite(value.x, -60, 60) && finite(value.z, -60, 60);
const color = (value         ) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const unique = (records                  ) => new Set(records.map(item => item.id)).size === records.length;

export function validate(value         , forPublish = false)                {
  try {
    const scene = value         ;
    if (scene.schemaVersion !== 1 || scene.id !== LOCAL_ID || !str(scene.title, 120) ||
      !scene.title.trim() || !str(scene.description, 1500)) return '전시 제목과 설명을 확인하세요.';
    const tracks=scene.soundtrack;
    if (tracks!==undefined && (!Array.isArray(tracks)||tracks.length>MAX_SOUNDTRACK_TRACKS||
      tracks.some(track=>!track||!validId(track.id)||!str(track.title,160)||!track.title.trim())||!unique(tracks))) {
      return 'BGM 목록을 확인하세요.';
    }
    if (scene.exhibitionEntry!==undefined && !validPoint(scene.exhibitionEntry?.seasonStart)) return '입장 전실 설정을 확인하세요.';
    if (!validPoint(scene.spawn) || !finite(scene.spawn.yaw, -360, 360)) return '입장 위치를 확인하세요.';
    const { wall, floor, ceiling, ambient, spot, spotAngle } = scene.appearance;
    if (![wall, floor, ceiling].every(color) || !finite(ambient, 0.1, 3) ||
      !finite(spot, 0, 35) || !finite(spotAngle, -85, 85)) return '공간 색상과 조명 값을 확인하세요.';
    if (scene.appearance.openCourtyard!==undefined && typeof scene.appearance.openCourtyard!=='boolean') {
      return '중정 정원 설정을 확인하세요.';
    }
    if (scene.appearance.courtyardTime!==undefined &&
      (!Number.isInteger(scene.appearance.courtyardTime)||!finite(scene.appearance.courtyardTime,0,1439))) {
      return '중정 채광 시간은 00:00부터 23:59까지로 설정하세요.';
    }
    if (!Array.isArray(scene.surfaces) || scene.surfaces.length > 180 ||
      !Array.isArray(scene.artworks) || scene.artworks.length > 100 ||
      !Array.isArray(scene.placements) || scene.placements.length > 160) return '장면 구성 한도를 초과했습니다.';
    for (const s of scene.surfaces) {
      if (!validId(s.id) || !['wall', 'partition'].includes(s.kind) || !validPoint(s.a) || !validPoint(s.b) ||
        !finite(length(s), 0.3, 60) || !finite(s.height, 1, 12) || !finite(s.thickness, 0.04, 1) ||
        !Array.isArray(s.openings) || s.openings.length > 16 || !unique(s.openings) ||
        (s.kind === 'partition' && s.openings.length)) return '벽 또는 파티션의 치수를 확인하세요.';
      if (s.intro!==undefined && (!s.intro || !str(s.intro.artist,120) || !str(s.intro.text,MAX_WALL_INTRO_LENGTH))) {
        return '벽면 작가명과 서문을 확인하세요.';
      }
      const style=s.intro?.style;
      if (style!==undefined && (!style || !finite(style.titleSize,50,180) || !finite(style.bodySize,50,180) ||
        !finite(style.x,0,100) || !finite(style.y,0,100) || !wallTextAlignments.includes(style.align))) {
        return '벽면 글씨 크기, 위치와 정렬을 확인하세요.';
      }
      let edge = 0;
      for (const o of [...s.openings].sort((a,b) => a.offset - b.offset)) {
        if (!validId(o.id) || !finite(o.offset, 0, length(s)) || !finite(o.width, 0.55, 12) ||
          !finite(o.height, CLEARANCE, s.height) || o.offset - o.width / 2 < edge - 1e-7 ||
          o.offset + o.width / 2 > length(s) + 1e-7) return '출입구가 벽을 벗어나거나 서로 겹칩니다.';
        edge = o.offset + o.width / 2;
      }
    }
    for (const a of scene.artworks) {
      if (!validId(a.id) || !validId(a.assetId) || !str(a.title, 120) || !a.title.trim() ||
        !str(a.artist, 120) || !str(a.description, 3000) || !Number.isInteger(a.pixelWidth) ||
        !Number.isInteger(a.pixelHeight) || !finite(a.pixelWidth, 1, 24000) ||
        !finite(a.pixelHeight, 1, 24000)) return '작품 정보 또는 이미지 크기를 확인하세요.';
    }
    if (![scene.surfaces, scene.artworks, scene.placements].every(group => unique(group))) return '중복 식별자가 있습니다.';
    for (const p of scene.placements) {
      const s = scene.surfaces.find(s => s.id === p.surfaceId);
      const a = scene.artworks.find(a => a.id === p.artId);
      if (!s || !a || !validId(p.id) || ![1,-1].includes(p.side) || !finite(p.offset, 0, 60) ||
        !finite(p.height, 0, 12) || !finite(p.width, 0.05, 30) ||
        typeof p.frame !== 'boolean' || typeof p.caption !== 'boolean') return '작품 설치 정보를 확인하세요.';
      const error = placementError(p, s, a);
      if (forPublish && error) return error;
    }
    if (forPublish && !scene.placements.length) return '전시할 작품을 한 점 이상 배치하세요.';
    if (forPublish && collides(scene.spawn, scene.surfaces)) return '입장 위치를 벽과 파티션에서 떨어뜨려 주세요.';
    return null;
  } catch {
    return '올바른 장면 데이터가 아닙니다.';
  }
}

export const SAMPLES = [
  { id: 'sample-1', title: '표면', pixelWidth: 724, pixelHeight: 566 },
  { id: 'sample-2', title: '간격', pixelWidth: 724, pixelHeight: 724 },
  { id: 'sample-3', title: '여백', pixelWidth: 550, pixelHeight: 724 }
];
const wall = (id        , a       , b       )          =>
  ({ id, a, b, kind: 'wall', height: 3.25, thickness: 0.18, openings: [] });

export function sampleScene()        {
  return {
    schemaVersion: 1, id: LOCAL_ID, title: 'Photography Gallery', description: '',
    surfaces: [
      wall('north', {x:-5,z:-4}, {x:5,z:-4}),
      wall('east', {x:5,z:-4}, {x:5,z:4}),
      wall('south', {x:5,z:4}, {x:-5,z:4}),
      wall('west', {x:-5,z:4}, {x:-5,z:-4})
    ],
    artworks: SAMPLES.map(a => ({ ...a, assetId:a.id, artist:'샘플 작품', description:'' })),
    placements: SAMPLES.map((a, i) => ({
      id: 'demo-'+i, artId: a.id, surfaceId: 'north', side: 1,
      offset: 2.1 + i*2.9, height: 1.64, width: i === 2 ? 1.26 : 1.8, frame:true, caption:true
    })),
    appearance: {wall:'#f4f3ef', floor:'#bdbbb5', ceiling:'#f5f4ef', ambient:1.45, spot:9, spotAngle:0},
    spawn: {x:0,z:2.45,yaw:0}
  };
}

export function demoScene()        {
  const scene=sampleScene();
  scene.surfaces.push({
    id:'entry-wing',kind:'partition',a:{x:-4.9,z:-.85},b:{x:-2.55,z:-.85},
    thickness:.19,height:2.72,openings:[]
  });
  scene.placements[0].offset=2.85;
  scene.placements[1].offset=7.12;
  scene.placements[2]={...scene.placements[2],surfaceId:'east',offset:4.6};
  scene.appearance={wall:'#f6f3eb',floor:'#b3ada2',ceiling:'#f8f6ef',ambient:1.54,spot:11,spotAngle:0};
  scene.spawn={x:-1.25,z:2.55,yaw:8};
  return scene;
}
