import * as T from 'three';
import { EYE_HEIGHT, exhibitionWallCopy, exhibitionVestibule, artworkFrameMargin, collides, courtyardGlazing, length, onSurface, roundGalleryBoundary, sceneBounds, surfaceAxes, walk, wallParts, wallTextDefaults } from './scene.js';
                                                                      
import {architecturalLightProbe, courtyardWallLighting, ceilingPaneling, ceilingTextures, downlights, finishCeilingGeometry, finishTextures, finishedWall, printShadowTexture, reflectCourtyardWindows, slimFrame, visitorShadowTexture, wallContactStrip, wallContactTexture} from './gallery-finish.js';
import {cameraObstacle, cameraSweep, makeVisitorAvatar} from './visitor-avatar.js';
import {loadVisitorModel} from './visitor-model.js';
import {courtyardGarden,courtyardLighting,courtyardRoof,courtyardSun,courtyardWindows,roundGalleryFloor} from './courtyard-garden.js';

let publishedPhotoOrigin         =null;
export function setPublishedPhotoOrigin(origin    ) {
  publishedPhotoOrigin=origin;
}

export function photoUrl(assetId        , variant = 'display') {
  if (publishedPhotoOrigin) {
    const path=/^sample-[123]$/.test(assetId)?'/samples/'+assetId+'-'+variant+'.jpg':
      '/api/assets/'+encodeURIComponent(assetId)+'/'+variant;
    return new URL(path,publishedPhotoOrigin).href;
  }
  if (document.documentElement.hasAttribute('data-static-exhibition')) {
    return new URL('./works/'+encodeURIComponent(assetId)+'-'+variant+'.jpg',import.meta.url).href;
  }
  return /^sample-[123]$/.test(assetId)
    ? '/samples/'+assetId+'-'+variant+'.jpg'
    : '/api/assets/'+encodeURIComponent(assetId)+'/'+variant;
}

                                                         
                                                                                            
const introductionReadDistance=6;
const introductionReadHint='눌러서 서문 읽기';

function entranceArrow(portal        ,door        ) {
  const shape=new T.Shape();
  shape.moveTo(-.047,-.99);
  shape.bezierCurveTo(-.047,-1.05,.047,-1.05,.047,-.99);
  shape.lineTo(.047,.28);
  shape.bezierCurveTo(.047,.51,-.103,.65,-.327,.65);
  shape.lineTo(-.62,.65);
  shape.lineTo(-.62,.74);
  shape.quadraticCurveTo(-.62,.775,-.65,.756);
  shape.lineTo(-.91,.63);
  shape.quadraticCurveTo(-.965,.601,-.91,.572);
  shape.lineTo(-.65,.446);
  shape.quadraticCurveTo(-.62,.427,-.62,.462);
  shape.lineTo(-.62,.552);
  shape.lineTo(-.327,.552);
  shape.bezierCurveTo(-.163,.552,-.047,.452,-.047,.28);
  shape.closePath();

  const arrow=new T.Mesh(new T.ShapeGeometry(shape,10),new T.MeshBasicMaterial({
    color:'#f0ede5',transparent:true,opacity:.73,depthWrite:false,toneMapped:false
  }));
  const {tangent}=surfaceAxes(portal);
  const threshold=onSurface(portal,door.offset);
  arrow.name='Exhibition entrance direction';
  arrow.position.set(threshold.x,.008,threshold.z);
  arrow.rotation.set(-Math.PI/2,Math.PI-Math.atan2(tangent.z,tangent.x),0,'YXZ');
  arrow.scale.setScalar(Math.min(1,door.width/1.54));
  arrow.raycast=()=>{};
  return arrow;
}

                
                   
                              
                           
                                                    
                                                   
                                                        
                                            
                                              
                                                    
                                                                         
                               
                                  
                                
                                      
                          
                         
  
                                         

function wallTextInk(wallColor       ) {
  const color=new T.Color(wallColor);
  return (color.r*.2126+color.g*.7152+color.b*.0722)>.24?'#2d2b27':'#f3f1ed';
}

function artistIntroTexture(intro                                                ,font       ,wallColor       ,hint        ) {
  const sheet=document.createElement('canvas');
  sheet.width=1024;
  const ctx=sheet.getContext('2d') ;
  const style=intro.style??wallTextDefaults;
  const title=intro.artist.trim();
  const body=intro.text.trim();
  const titleSize=78*style.titleSize/100;
  const bodySize=38*style.bodySize/100;
  const lineHeight=54*style.bodySize/100;
  const textWidth=910;
  const textFont='400 '+bodySize+'px '+font;
  ctx.font=textFont;
  const lines                             =[];
  for (const paragraph of body.split(/\r\n?|\n/)) {
    const text=paragraph.trim();
    if (!text) {
      if (body) lines.push({text:'',last:true});
      continue;
    }
    let line='';
    for (const word of text.split(/\s+/)) {
      const joined=line?line+' '+word:word;
      if (ctx.measureText(joined).width<=textWidth) {line=joined;continue;}
      if (line) lines.push({text:line,last:false});
      line='';
      for (const char of word) {
        if (line && ctx.measureText(line+char).width>textWidth) {
          lines.push({text:line,last:false});
          line='';
        }
        line+=char;
      }
    }
    if (line) lines.push({text:line,last:true});
  }
  const titleBaseline=title?7+titleSize:0;
  const bodyBaseline=title?titleBaseline+37+bodySize:20+bodySize;
  const contentHeight=lines.length?bodyBaseline+lines.length*lineHeight+10:titleBaseline+27;
  sheet.height=Math.ceil(contentHeight+(hint?30:0));
  ctx.fillStyle=wallTextInk(wallColor);
  ctx.textAlign=style.align==='justify'?'left':style.align;
  const start=48;
  const x=style.align==='center'?start+textWidth/2:style.align==='right'?start+textWidth:start;
  ctx.font='650 '+titleSize+'px '+font;
  if (title) ctx.fillText(title,x,titleBaseline,textWidth);
  ctx.font=textFont;
  lines.forEach(({text,last},index)=>{
    if (!text) return;
    const y=bodyBaseline+index*lineHeight;
    const words=text.split(' ');
    if (style.align!=='justify'||last||words.length<2) {
      ctx.fillText(text,x,y,textWidth);
      return;
    }
    const widths=words.map(word=>ctx.measureText(word).width);
    const gap=(textWidth-widths.reduce((sum,width)=>sum+width,0))/(words.length-1);
    let left=start;
    words.forEach((word,i)=>{
      ctx.fillText(word,left,y);
      left+=widths[i]+gap;
    });
  });
  if (hint) {
    ctx.globalAlpha=.65;
    ctx.font='550 25px '+font;
    ctx.fillText(introductionReadHint,x,sheet.height-9,textWidth);
  }
  const texture=new T.CanvasTexture(sheet);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}
const touchOffsets=[0,-.5,.5,-1,1];
const captionTouchSamples=touchOffsets.flatMap(dx=>touchOffsets.map(dy=>({dx,dy})))
  .filter(({dx,dy})=>dx*dx+dy*dy>0 && dx*dx+dy*dy<=1)
  .sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy));

function paintLine(paint                         ,text       ,y       ,width       ) {
  const characters=Array.from(text.replace(/\s+/g,' ').trim()).slice(0,220);
  const line=characters.join('');
  if (paint.measureText(line).width<=width) {
    paint.fillText(line,42,y);
    return;
  }
  while (characters.length && paint.measureText(characters.join('')+'…').width>width) characters.pop();
  paint.fillText(characters.join('').trimEnd()+'…',42,y);
}

function exhibitionSign(intro                                                   ,font       ,wallColor       ,hint        ) {
  const sheet=document.createElement('canvas');
  sheet.width=1024;
  const paint=sheet.getContext('2d') ;
  const width=880;
  const x=952;
  const lines=[{text:intro.title,y:91,style:'650 65px',alpha:1}];
  if (intro.subtitle) lines.push({text:intro.subtitle,y:147,style:'430 36px',alpha:1});
  if (intro.artists) lines.push({text:intro.artists,y:209,style:'600 30px',alpha:1});
  let y=lines[lines.length-1].y+73;
  const wrap=(text       ,step       ,style       ,alpha=1)=>{
    paint.font=style+' '+font;
    let line='';
    for (const word of text.split(/\s+/)) {
      const next=line ? line+' '+word : word;
      if (line && paint.measureText(next).width>width) {
        lines.push({text:line,y,style,alpha});
        y+=step;
        line=word;
      } else line=next;
    }
    if (line) lines.push({text:line,y,style,alpha});
    y+=step+26;
  };
  // Long introductions are readable in full in the viewer dialog.
  if (intro.artists) {
    for (const text of intro.paragraphs) wrap(text,45,'450 31px');
  } else {
    const text=intro.paragraphs.join(' ').replace(/\s+/g,' ').trim();
    wrap(text.length>440?text.slice(0,440).trimEnd()+'…':text,45,'450 31px');
  }
  if (intro.coda) wrap(intro.coda,38,'italic 27px',.82);
  if (hint) lines.push({text:introductionReadHint,y,style:'550 27px',alpha:.65});
  sheet.height=lines[lines.length-1].y+38;
  paint.textAlign='right';
  paint.fillStyle=wallTextInk(wallColor);
  for (const line of lines) {
    paint.globalAlpha=line.alpha;
    paint.font=line.style+' '+font;
    paint.fillText(line.text,x,line.y,width);
  }
  const texture=new T.CanvasTexture(sheet);
  texture.colorSpace=T.SRGBColorSpace;
  texture.needsUpdate=true;
  return texture;
}

export function mountGallery(canvas                   , data      , options        ) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'});
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = options.editor ? T.NoToneMapping : T.NeutralToneMapping;
  const world = new T.Scene();
  world.background = new T.Color(data.appearance.ceiling);
  const camera = new T.PerspectiveCamera(60, 1, 0.045, 175);
  const vestibule=options.vestibule??(options.editor && data.exhibitionEntry ? exhibitionVestibule(data) : null);
  const canReadIntroductions=!options.editor && !!options.onIntroduction;
  const seasonStart=vestibule?.seasonStart??data.spawn;
  if (vestibule) data=vestibule.layout;
  const bounds=sceneBounds(data);
  const galleryBounds=vestibule?sceneBounds({...data,spawn:{...seasonStart,yaw:0},
    surfaces:roundGalleryBoundary(data)??data.surfaces}):bounds;
  const sceneHeight = Math.max(2.7,...data.surfaces.filter(s => s.kind === 'wall').map(s => s.height));
  const textures = new Map                     ();
  const ownedTextures = new Set();
  let disposed = false;
  const keys = new Set        ();
  let joystick = {x:0,y:0};
  let active = false;
  let modal = false;
  let contextLost=false;
  let pageHidden=false;
  let background=!options.editor && !!document.hidden;
  let yaw = data.spawn.yaw * Math.PI / 180;
  let avatarFacing=yaw;
  let avatarHeading=yaw;
  let pitch = 0;
  let position = {x:data.spawn.x,z:data.spawn.z};
  let openingPose={position,yaw,pitch,target:null                  };
  let openingPlacement=options.openingPlacement;
  let avatar             =null;
  let fallback                                          =null;
  let model                                                  =null;
  let thirdPerson=false, followDistance=1;
  let shoulderBlend=1, showAvatar=true;
  let arrivalFocus               =null;
  let arrivalWeight=0, leavingArrival=false;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const followLength=2.8;
  const obstacles                                    =[];
  const clearCamera=cameraSweep(obstacles);
  const eye=new T.Vector3(), followOffset=new T.Vector3(), focus=new T.Vector3();
  const arrivalFollowLength=()=>T.MathUtils.lerp(2.8,1.8,T.MathUtils.smoothstep(camera.aspect,.65,1.25));
  function cameraOffset(angle       ,weight       ,blend       ) {
    const shoulder=(camera.aspect<.8?T.MathUtils.lerp(.4,.82,weight):T.MathUtils.lerp(.55,.9,weight))*blend;
    const sine=Math.sin(angle), cosine=Math.cos(angle);
    const distance=T.MathUtils.lerp(followLength,arrivalFollowLength(),weight);
    return followOffset.set(shoulder*cosine-distance*sine,T.MathUtils.lerp(-.34,.14,weight),shoulder*sine+distance*cosine);
  }
  function availableCamera(origin          ,offset          ) {
    const extension=1.12;
    const limit=clearCamera(origin,offset.multiplyScalar(extension))*extension;
    offset.multiplyScalar(1/extension);
    const margin=.09;
    const overlap=Math.max(margin-Math.abs(limit-1),0);
    return Math.max(0,Math.min(1,limit)-overlap*overlap/(4*margin));
  }
  function preferredShoulder(origin          ,angle       ,weight       ) {
    const full=clearCamera(origin,cameraOffset(angle,weight,1));
    if (full===1) return 1;
    const centered=clearCamera(origin,cameraOffset(angle,weight,0));
    return 1-T.MathUtils.smoothstep(centered-full,.012,.13);
  }
  function leaveArrival() {
    if (!arrivalFocus) return;
    if (thirdPerson && !reducedMotion.matches) leavingArrival=true;
    else {
      arrivalFocus=null;
      arrivalWeight=0;
      leavingArrival=false;
    }
  }
  const putCamera = (dt=0, snap=false) => {
    if (leavingArrival) {
      arrivalWeight=Math.max(0,arrivalWeight-dt/.26);
      if (!arrivalWeight) {
        arrivalFocus=null;
        leavingArrival=false;
      }
    }
    eye.set(position.x,EYE_HEIGHT,position.z);
    if (!thirdPerson || !avatar) {
      camera.rotation.set(pitch,-yaw,0,'YXZ');
      camera.position.copy(eye);
      if (avatar) avatar.visible=false;
      return;
    }
    const sine=Math.sin(yaw), cosine=Math.cos(yaw);
    const framingWeight=T.MathUtils.smoothstep(arrivalWeight,0,1);
    const preferred=preferredShoulder(eye,yaw,framingWeight);
    shoulderBlend=snap ? preferred : T.MathUtils.damp(shoulderBlend,preferred,14,dt);
    cameraOffset(yaw,framingWeight,shoulderBlend);
    const available=availableCamera(eye,followOffset);
    followDistance=snap ? available : Math.min(available,T.MathUtils.damp(followDistance,available,16,dt));
    showAvatar=followDistance>(showAvatar?.30:.40);
    camera.position.copy(eye).addScaledVector(followOffset,followDistance);
    const range=4.8;
    focus.copy(eye).add(followOffset.set(Math.cos(pitch)*sine,Math.sin(pitch),-Math.cos(pitch)*cosine).multiplyScalar(range));
    focus.y-=.23;
    const avatarRange=Math.hypot(eye.x-camera.position.x,eye.z-camera.position.z);
    if (followDistance>.30) {
      const floorAngle=Math.atan2(.02-camera.position.y,avatarRange);
      const frameAngle=floorAngle+T.MathUtils.degToRad(camera.fov*.47);
      const focusRange=Math.hypot(focus.x-camera.position.x,focus.z-camera.position.z);
      const framedY=camera.position.y+focusRange*Math.tan(frameAngle);
      const framing=(1-T.MathUtils.smoothstep(Math.abs(pitch),.1,.65))*
        T.MathUtils.smoothstep(followDistance,.30,.48);
      focus.y=T.MathUtils.lerp(focus.y,Math.min(focus.y,framedY),framing);
    }
    if (arrivalFocus) focus.lerp(arrivalFocus,framingWeight);
    camera.lookAt(focus);
    avatar.position.set(position.x,0,position.z);
    avatar.rotation.y=-avatarFacing;
    avatar.visible=showAvatar;
  };
  putCamera();

  const white = new T.MeshStandardMaterial({color:data.appearance.wall,roughness:.94,vertexColors:!options.editor});
  const floor = new T.MeshStandardMaterial({color:data.appearance.floor,roughness:options.editor?.93:.83});
  const ceiling = new T.MeshStandardMaterial({color:data.appearance.ceiling, roughness:0.92});
  const frame = new T.MeshStandardMaterial({color:options.editor?0x242623:0x383733,roughness:options.editor?.77:.49,metalness:options.editor?0:.31});
  const frameEdge = .013;

  const roomWidth = galleryBounds.maxX-galleryBounds.minX;
  const roomDepth = galleryBounds.maxZ-galleryBounds.minZ;
  const center = {x:(galleryBounds.maxX+galleryBounds.minX)/2,z:(galleryBounds.maxZ+galleryBounds.minZ)/2};
  const courtyard=data.appearance.openCourtyard?courtyardGlazing(data):null;
  const round=roundGalleryBoundary(data);
  const daylight=courtyardLighting(data.appearance.courtyardTime);
  const sunlight=courtyard?courtyardSun(center,roomWidth,roomDepth,options.editor?0:
    Math.min(renderer.capabilities.maxTextureSize,matchMedia('(pointer: coarse)').matches?1536:2048),daylight):null;
  if (sunlight?.castShadow) {
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    ceiling.shadowSide=T.DoubleSide;
  }
  let probe                        ;
  const glazedWalls=new Set(courtyard?.map(surface=>surface.id));
  const captionFont=getComputedStyle(document.documentElement).getPropertyValue('--gallery-font').trim() || 'system-ui, sans-serif';
  if (!options.editor) {
    const setFinish=(material                       ,textures                                  ,
      bumpScale       ,spanX=1,spanY=1)=>{
      const {color,detail}=textures;
      const anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
      for (const texture of [color,detail]) {
        texture.repeat.set(spanX,spanY);
        texture.anisotropy=anisotropy;
        ownedTextures.add(texture);
      }
      material.map=color;
      material.bumpMap=detail;
      material.roughnessMap=detail;
      material.bumpScale=bumpScale;
      material.roughness=1;
    };
    setFinish(white,finishTextures(false),.006);
    setFinish(floor,finishTextures(true),.0045,roomWidth/3.6,roomDepth/3.6);
    setFinish(ceiling,ceilingTextures(),.0045);
    ceilingPaneling(ceiling,center,courtyard,!!(round&&courtyard),daylight.daylight);
    if (courtyard && round) {
      probe=architecturalLightProbe(daylight.bearing,daylight.tint,daylight.daylight);
      ownedTextures.add(probe);
      floor.envMap=frame.envMap=probe;
      floor.envMapIntensity=.19;
      frame.envMapIntensity=.62;
      courtyardWallLighting(white,center,courtyard,sceneHeight,daylight.bearing,daylight.daylight,daylight.tint);
      reflectCourtyardWindows(floor,courtyard,center,daylight.daylight,daylight.bearing,daylight.tint);
    }
    ceiling.emissive.copy(ceiling.color);
    ceiling.emissiveIntensity=courtyard ? T.MathUtils.lerp(.19,.078,daylight.daylight) : .19;
  }
  const floorGeometry=round?roundGalleryFloor(round,roomWidth,roomDepth,center):new T.PlaneGeometry(roomWidth,roomDepth);
  const physicalFloor = new T.Mesh(floorGeometry,floor);
  physicalFloor.receiveShadow=!!sunlight?.castShadow;
  physicalFloor.position.set(center.x,0,center.z);
  physicalFloor.rotation.x = -Math.PI/2;
  world.add(physicalFloor);
  const roof=courtyard||round?courtyardRoof(courtyard,roomWidth,roomDepth,center,round??undefined):
    new T.PlaneGeometry(roomWidth,roomDepth);
  if (!options.editor) finishCeilingGeometry(roof);
  const top = new T.Mesh(roof,ceiling);
  top.castShadow=!!sunlight?.castShadow;
  top.position.set(center.x,sceneHeight,center.z);
  top.rotation.x = Math.PI/2;
  world.add(top);
  if (vestibule) {
    const {portal,door,outline}=vestibule;
    const {tangent}=surfaceAxes(portal);
    const angle=-Math.atan2(tangent.z,tangent.x);
    const floorShape=new T.Shape(outline.map(point=>new T.Vector2(point.x,-point.z)));
    const floorExtension=new T.Mesh(new T.ShapeGeometry(floorShape),floor);
    const floorUV=floorExtension.geometry.getAttribute('uv');
    for (let i=0;i<floorUV.count;i++) {
      floorUV.setXY(i,.5+(floorUV.getX(i)-center.x)/roomWidth,.5+(floorUV.getY(i)+center.z)/roomDepth);
    }
    floorExtension.rotation.x=-Math.PI/2;
    floorExtension.receiveShadow=!!sunlight?.castShadow;
    const roofShape=new T.Shape(outline.map(point=>new T.Vector2(point.x,point.z)));
    const roofExtension=new T.Mesh(new T.ShapeGeometry(roofShape),ceiling);
    finishCeilingGeometry(roofExtension.geometry);
    roofExtension.position.y=portal.height;
    roofExtension.rotation.x=Math.PI/2;
    roofExtension.castShadow=!!sunlight?.castShadow;
    world.add(floorExtension,roofExtension,entranceArrow(portal,door));

    const casing=new T.MeshStandardMaterial({color:'#41413b',roughness:.47,metalness:.38,envMap:probe??null});
    const trim=(offset       ,y       ,w       ,h       )=>{
      const at=onSurface(portal,offset);
      const mesh=new T.Mesh(new T.BoxGeometry(w,h,portal.thickness+.045),casing);
      mesh.position.set(at.x,y,at.z);
      mesh.rotation.y=angle;
      world.add(mesh);
    };
    trim(door.offset-door.width/2,door.height/2,.045,door.height);
    trim(door.offset+door.width/2,door.height/2,.045,door.height);
    trim(door.offset,door.height,door.width+.045,.045);
    const solid=wallParts(portal).filter(part=>part.bottom===0)
      .sort((a,b)=>(b.to-b.from)-(a.to-a.from))[0];
    const intro=exhibitionWallCopy(data);
    if (intro && solid && solid.to-solid.from>.36) {
      const map=exhibitionSign(intro,captionFont,data.appearance.wall,canReadIntroductions);
      map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      ownedTextures.add(map);
      const aspect=map.image.height/map.image.width;
      const signWidth=Math.min(1.84,solid.to-solid.from-.28,(portal.height-.35)/aspect);
      const sign=new T.Mesh(new T.PlaneGeometry(signWidth,signWidth*aspect),
        new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
      const signAt=onSurface(portal,(solid.from+solid.to)/2,-portal.thickness/2-.013);
      sign.position.set(signAt.x,portal.height/2,signAt.z);
      sign.rotation.y=angle+Math.PI;
      if (canReadIntroductions) sign.userData.introduction='exhibition';
      else sign.raycast=()=>{};
      world.add(sign);
    }
  }
  const courtyardAssets=new AbortController();
  let updateSeason                                                            ;
  if (courtyard && sunlight) {
    const garden=courtyardGarden(courtyard,courtyardAssets.signal,()=>{
      if (sunlight.castShadow) renderer.shadowMap.needsUpdate=true;
    },daylight,round?seasonStart:undefined);
    updateSeason=garden.updateSeason;
    world.add(garden.group,courtyardWindows(courtyard,daylight,probe),sunlight,sunlight.target);
  }
  const renderGallery=(now=performance.now())=>{
    updateSeason?.(position,now,camera.position);
    renderer.render(world,camera);
  };

  if (options.editor) {
    const grid = new T.GridHelper(1,26,0x817e77,0x817e77);
    grid.position.set(center.x,0.002,center.z);
    grid.scale.set(roomWidth,1,roomDepth);
    grid.material.transparent = true;
    grid.material.opacity = 0.12;
    world.add(grid);
  } else {
    const lamps=downlights(data,sceneHeight);
    if (lamps) world.add(lamps);
  }

  const ambientColor=courtyard?new T.Color('#e8e4db').lerp(new T.Color('#eaf1ff'),daylight.daylight):0xfffdfa;
  const ambientStrength=courtyard?T.MathUtils.lerp(.43,.53,daylight.daylight):.88;
  world.add(new T.HemisphereLight(ambientColor,options.editor?0xd5cbbd:0xe8e3db,
    data.appearance.ambient*(options.editor?1:ambientStrength)));
  const ceilingLight = new T.DirectionalLight(options.editor?0xfff6e8:0xfffaf4,
    options.editor?.65:(courtyard ? T.MathUtils.lerp(.31,.12,daylight.daylight) : .23));
  ceilingLight.position.set(4,8,3);
  world.add(ceilingLight);

  const contactDepth=.25;
  const contact = options.editor ? null : new T.MeshBasicMaterial({color:0x4c463e,map:wallContactTexture(),
    transparent:true,opacity:.15,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  if (contact?.map) ownedTextures.add(contact.map);
  const ceilingContact=contact?.clone();
  if (ceilingContact) ceilingContact.opacity=.11;
  for (const surface of data.surfaces) {
    if (glazedWalls.has(surface.id)) {
      if (!options.editor) for (const part of wallParts(surface)) obstacles.push(cameraObstacle(surface,part));
      continue;
    }
    const {tangent,distance} = surfaceAxes(surface);
    const rotation = -Math.atan2(tangent.z,tangent.x);
    const works=data.placements.filter(p=>p.surfaceId===surface.id);
    if (surface.intro && (surface.intro.artist.trim() || surface.intro.text.trim())) {
      const map=artistIntroTexture(surface.intro,captionFont,data.appearance.wall,canReadIntroductions);
      map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      ownedTextures.add(map);
      const width=Math.min(1.78,distance*.82,surface.height*.72*map.image.width/map.image.height);
      const height=width*map.image.height/map.image.width;
      const titleWall=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,
        transparent:true,depthWrite:false,toneMapped:false}));
      const style=surface.intro.style??wallTextDefaults;
      const offset=T.MathUtils.lerp(width/2,distance-width/2,style.x/100);
      const elevation=T.MathUtils.clamp(surface.height*style.y/100,height/2,surface.height-height/2);
      const center=onSurface(surface,offset,surface.thickness/2+.012);
      titleWall.position.set(center.x,elevation,center.z);
      titleWall.rotation.y=rotation;
      if (canReadIntroductions) titleWall.userData.introduction=surface.intro;
      else titleWall.raycast=()=>{};
      world.add(titleWall);
    }
    for (const part of wallParts(surface)) {
      const width = part.to-part.from;
      const height = part.top-part.bottom;
      if (width < 0.00001 || height < 0.00001) continue;
      const p = onSurface(surface,(part.from+part.to)/2);
      const geometry=options.editor ? new T.BoxGeometry(width,height,surface.thickness) :
        finishedWall(surface,part,works,data.appearance.spot,data.appearance.spotAngle);
      const wall = new T.Mesh(geometry,white);
      wall.castShadow=wall.receiveShadow=!!sunlight?.castShadow;
      wall.userData.surfaceId=surface.id;
      wall.position.set(p.x,(part.top+part.bottom)/2,p.z);
      wall.rotation.y = rotation;
      world.add(wall);
      if (!options.editor) obstacles.push(cameraObstacle(surface,part));
      if (ceilingContact && surface.kind==='wall' && Math.abs(part.top-sceneHeight)<.015) {
        const depth=.35;
        for (const side of [1,-1]) {
          const edge=onSurface(surface,(part.from+part.to)/2,side*(surface.thickness+depth)/2);
          const shadow=new T.Mesh(new T.PlaneGeometry(width,depth),ceilingContact);
          const uv=shadow.geometry.getAttribute('uv');
          for (let i=0;i<uv.count;i++) uv.setX(i,.5);
          shadow.position.set(edge.x,sceneHeight-.002,edge.z);
          shadow.rotation.set(Math.PI/2,rotation+(side===1?Math.PI:0),0,'YXZ');
          shadow.raycast=()=>{};
          world.add(shadow);
        }
      }
      if (contact && part.bottom===0) {
        for (const side of [1,-1]) {
          const outline=onSurface(surface,(part.from+part.to)/2,side*(surface.thickness+contactDepth)/2);
          const fadeStart=part.from>0 || surface.kind==='partition';
          const fadeEnd=part.to<distance || surface.kind==='partition';
          const shadow=new T.Mesh(wallContactStrip(width,contactDepth,side===1?fadeStart:fadeEnd,
            side===1?fadeEnd:fadeStart),contact);
          shadow.position.set(outline.x,.002,outline.z);
          shadow.rotation.set(-Math.PI/2,rotation+(side===-1?Math.PI:0),0,'YXZ');
          shadow.raycast=()=>{};
          world.add(shadow);
        }
      }
    }
  }

  const far = new T.MeshBasicMaterial({color:0x9d9c95});
  const loader = new T.TextureLoader();
  const ray = new T.Raycaster();
  const visibleArtwork                                               = [];
  const captionHints                                  =[];
  const captionGap=options.editor ? .045 : .103/2;
  const captionOutline=options.editor?null:new T.LineBasicMaterial({color:0x4d594e,transparent:true,opacity:.66,
    depthWrite:false,toneMapped:false});
  const touch = matchMedia('(pointer:coarse)');
  const lightCandidates = [];
  const printShadow = !options.editor && data.placements.length ?
    new T.MeshBasicMaterial({color:0x3d352d,map:printShadowTexture(),transparent:true,
      opacity:.23,depthWrite:false,toneMapped:false}) : null;
  if (printShadow?.map) ownedTextures.add(printShadow.map);
  for (const p of data.placements) {
    const surface = data.surfaces.find(s => s.id === p.surfaceId);
    const art = data.artworks.find(a => a.id === p.artId);
    if (!surface || !art || length(surface) < 0.01) continue;
    const {tangent} = surfaceAxes(surface);
    const rotation = -Math.atan2(tangent.z,tangent.x)+(p.side===-1?Math.PI:0);
    const depth = surface.thickness/2;
    const frameDepth=T.MathUtils.clamp(p.width*.014,.017,.027);
    const printDepth=options.editor?.035:p.frame ? .008+frameDepth-.004 : .012;
    const pt = onSurface(surface,p.offset,p.side*(depth+printDepth));
    const height = p.width*art.pixelHeight/art.pixelWidth;
    const frameMargin=p.frame ? artworkFrameMargin(p.width,height) : 0;
    const picture = new T.Mesh(new T.PlaneGeometry(p.width,height),new T.MeshBasicMaterial({color:0xffffff, toneMapped:false}));
    picture.position.set(pt.x,p.height,pt.z);
    picture.rotation.y = rotation;
    const workTarget={art,placementId:p.id,surfaceId:surface.id};
    picture.userData={...workTarget,frameMargin};
    picture.material.color.set(far.color);
    world.add(picture);
    visibleArtwork.push(picture);
    const shadowRadius=p.frame?.135:.10;
    const shadowOffset=.025;
    if (printShadow && wallParts(surface).some(part=>
      p.offset-p.width/2-shadowRadius>=part.from && p.offset+p.width/2+shadowRadius<=part.to &&
      p.height-shadowOffset-height/2-shadowRadius>=part.bottom &&
      p.height-shadowOffset+height/2+shadowRadius<=part.top)) {
      const behind=onSurface(surface,p.offset,p.side*(depth+.005));
      const print=new T.Mesh(new T.PlaneGeometry(p.width+2*shadowRadius,height+2*shadowRadius),printShadow);
      print.position.set(behind.x,p.height-shadowOffset,behind.z);
      print.rotation.y=rotation;
      print.raycast=()=>{};
      world.add(print);
    }
    if (p.frame) {
      const fpt = onSurface(surface,p.offset,p.side*(depth+(options.editor?.014:.008)));
      const geometry=options.editor ? new T.BoxGeometry(p.width+2*frameMargin,height+2*frameMargin,.035) :
        slimFrame(p.width,height,frameEdge,frameDepth);
      const moulding = new T.Mesh(geometry,frame);
      moulding.position.set(fpt.x,p.height,fpt.z);
      moulding.rotation.y = rotation;
      if (!options.editor) moulding.userData=workTarget;
      world.add(moulding);
    }
    if (p.caption) {
      const sheet = document.createElement('canvas');
      sheet.width = 1024;
      sheet.height = art.description?340: art.artist?265:190;
      const paint = sheet.getContext('2d') ;
      paint.fillStyle = options.editor?'#faf9f5':'#f3f2eb';
      paint.fillRect(0,0,sheet.width,sheet.height);
      paint.fillStyle = '#20211c';
      paint.font = (options.editor?'650 88px ':'720 92px ')+captionFont;
      paintLine(paint,art.title,117,948);
      if (art.artist) {
        paint.fillStyle = options.editor?'#44453d':'#30312a';
        paint.font = (options.editor?'550 74px ':'650 74px ')+captionFont;
        paintLine(paint,art.artist,214,948);
      }
      if (art.description) {
        paint.fillStyle = options.editor?'#4a4b43':'#383932';
        paint.font = (options.editor?'500 66px ':'600 66px ')+captionFont;
        paintLine(paint,art.description,art.artist?297:215,948);
      }
      const texture = new T.CanvasTexture(sheet);
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = Math.min(12,renderer.capabilities.getMaxAnisotropy());
      ownedTextures.add(texture);
      const pictureBottom = p.height-height/2-frameMargin;
      const captionScale = options.editor ? 1 : .41;
      const available = Math.max(.01,pictureBottom-captionGap-.01);
      const tagWidth = Math.min(.91*captionScale,p.width*captionScale,available*sheet.width/sheet.height);
      const tagHeight=tagWidth*sheet.height/sheet.width;
      const tag = new T.Mesh(new T.PlaneGeometry(tagWidth,tagHeight),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
      const labelOffset=options.editor?p.offset:p.offset-p.side*((p.width-tagWidth)/2+frameMargin);
      const labelPoint = onSurface(surface,labelOffset,p.side*(depth+0.014));
      tag.position.set(labelPoint.x,Math.max(tagHeight/2+.01,pictureBottom-captionGap-tagHeight/2),labelPoint.z);
      tag.rotation.y = rotation;
      tag.userData={...workTarget,caption:true};
      world.add(tag);
      if (captionOutline) {
        const x=tagWidth/2+.008, y=tagHeight/2+.008;
        const geometry=new T.BufferGeometry().setFromPoints([
          new T.Vector3(-x,-y,.002),new T.Vector3(x,-y,.002),
          new T.Vector3(x,y,.002),new T.Vector3(-x,y,.002)
        ]);
        const outline=new T.LineLoop(geometry,captionOutline);
        outline.visible=false;
        tag.add(outline);
        captionHints.push({tag,outline});
      }
    }
    lightCandidates.push({p,surface,pt});
  }

  // Visitor lighting is fixed in the wall finish. The editor retains its local work lights.
  const lightSlots = Array.from({length:options.editor?Math.min(4,lightCandidates.length):0},() => {
    const spot = new T.SpotLight(0xfff5e6,data.appearance.spot,7,.48,.85,2);
    world.add(spot,spot.target);
    return spot;
  });
  let lastUpdate = -Infinity;
  let lastNearbyCheck = -Infinity;
  const photoRevealDistance=1.2;
  const photoHideDistance=1.32;
  let nearbyPicture                                   =null;
  const projection = new T.Vector3();
  const photoCorner = new T.Vector3();
  const photoLowerLeft = new T.Vector3();
  const direction = new T.Vector3();
  const sightOrigin = new T.Vector3();
  function restorePose(next                ,angle       ,tilt=0,target               =null) {
    blur();
    drag=null;
    position=next;
    yaw=angle;
    avatarFacing=yaw;
    avatarHeading=yaw;
    pitch=tilt;
    arrivalFocus=target;
    arrivalWeight=target?1:0;
    leavingArrival=false;
    followDistance=1;
    showAvatar=true;
    putCamera(0,true);
    lastUpdate=-Infinity;
    lastNearbyCheck=-Infinity;
    clearNearby();
    if (modal && !background && !contextLost && !options.editor) {
      const now=performance.now();
      updateResources(now);
      renderGallery();
    }
  }
  function jumpToArtwork(artId       , placementId        ) {
    world.updateMatrixWorld(true);
    const framed=!options.editor;
    const composition=new T.PerspectiveCamera(camera.fov,camera.aspect,camera.near,camera.far);
    const corner=new T.Vector3();
    for (const {p,surface} of lightCandidates) {
      if (p.artId!==artId || (placementId && p.id!==placementId)) continue;
      const picture = visibleArtwork.find(item=>item.userData.placementId===p.id) ;
      const halfAngle = Math.tan(T.MathUtils.degToRad(camera.fov/2));
      const artworkHeight = (picture.geometry                   ).parameters.height;
      const fitDistance=framed ? Math.max(p.width/(camera.aspect*1.5),artworkHeight/1.44)/halfAngle :
        Math.max(p.width/camera.aspect,artworkHeight)*.65/halfAngle;
      const preferred=T.MathUtils.clamp(fitDistance-(framed && thirdPerson?arrivalFollowLength():0),framed?1.25:1.45,5.5);
      const distances=[preferred,preferred+.65,preferred+1.3,2.4,3.4,preferred*.8,.85,.55,.32];
      let best                                                                 =null;
      for (const distance of new Set(distances)) {
        for (const offset of [0,.42,-.42,.84,-.84]) {
          const next = onSurface(surface,p.offset+offset,p.side*(surface.thickness/2+distance));
          if (next.x<=bounds.minX || next.x>=bounds.maxX || next.z<=bounds.minZ || next.z>=bounds.maxZ ||
            collides(next,data.surfaces)) continue;
          sightOrigin.set(next.x,EYE_HEIGHT,next.z);
          direction.subVectors(picture.position,sightOrigin).normalize();
          ray.set(sightOrigin,direction);
          const hit = ray.intersectObjects(world.children,false).find(contact=>contact.object instanceof T.Mesh);
          if (hit?.object!==picture) continue;
          const angle=Math.atan2(direction.x,-direction.z), tilt=Math.asin(direction.y);
          if (framed && thirdPerson) {
            const blend=preferredShoulder(sightOrigin,angle,1);
            const offset=cameraOffset(angle,1,blend);
            sightOrigin.addScaledVector(offset,availableCamera(sightOrigin,offset));
            direction.subVectors(picture.position,sightOrigin).normalize();
            ray.set(sightOrigin,direction);
            if (ray.intersectObjects(world.children,false).find(contact=>contact.object instanceof T.Mesh)?.object!==picture) continue;
          }
          if (!framed) {restorePose(next,angle,tilt);return true;}
          composition.position.copy(sightOrigin);
          composition.lookAt(picture.position);
          composition.updateMatrixWorld(true);
          let crop=0;
          for (const x of [-p.width/2,p.width/2]) for (const y of [-artworkHeight/2,artworkHeight/2]) {
            corner.set(x,y,0).applyMatrix4(picture.matrixWorld).project(composition);
            crop=Math.max(crop,Math.abs(corner.x),Math.abs(corner.y));
          }
          if (crop<=.82) {restorePose(next,angle,tilt,picture.position);return true;}
          if (!best || crop<best.crop) best={next,angle,tilt,crop};
        }
      }
      if (best) {restorePose(best.next,best.angle,best.tilt,picture.position);return true;}
    }
    return false;
  }
  function clearNearby() {
    nearbyPicture=null;
    lastNearbyCheck=-Infinity;
    options.onNearby?.(null,'');
    options.onPhotoAnchor?.(null);
  }
  function projectPhotoCorner(picture                              ) {
    const {width,height}=picture.geometry.parameters;
    const margin=picture.userData.frameMargin          ;
    const right=width/2+margin, lower=-height/2-margin;
    const front=margin ? .006 : 0;
    photoCorner.set(right,lower,front).applyMatrix4(picture.matrixWorld).project(camera);
    photoLowerLeft.set(-right,lower,front).applyMatrix4(picture.matrixWorld).project(camera);
    if (Math.abs(photoCorner.z)>1 || Math.abs(photoLowerLeft.z)>1 ||
        Math.abs(photoCorner.x)>.99 || Math.abs(photoCorner.y)>.98) {
      projection.copy(picture.position).project(camera);
      if (Math.abs(projection.x)>.99 || Math.abs(projection.y)>.98 || Math.abs(projection.z)>1) return null;
    }
    const bottom=(1-Math.min(photoCorner.y,photoLowerLeft.y))*50;
    projection.set(right,lower-captionGap,front).applyMatrix4(picture.matrixWorld).project(camera);
    const y=Math.max((1-projection.y)*50,bottom);
    const compact=Math.abs(photoCorner.z)>1 || Math.abs(photoLowerLeft.z)>1 || (1-y/100)*canvas.clientHeight<44;
    if (compact && thirdPerson) return null;
    return {x:T.MathUtils.clamp((photoCorner.x+1)*50,1,99),y,compact};
  }
  function updateNearby(now       ,force=false) {
    if (!options.onNearby || !active || modal || background || contextLost) return;
    camera.updateMatrixWorld();
    if (force || now-lastNearbyCheck>=100) {
      lastNearbyCheck=now;
      const candidates=[];
      for (const picture of visibleArtwork) {
        const distance=eye.distanceTo(picture.position);
        const current=picture===nearbyPicture;
        if (distance>(current?photoHideDistance:photoRevealDistance) || !projectPhotoCorner(picture)) continue;
        projection.copy(picture.position).project(camera);
        candidates.push({picture,score:distance+.7*Math.hypot(projection.x,projection.y)-(current?.16:0)});
      }
      candidates.sort((a,b)=>a.score-b.score);
      const visible=candidates.find(({picture})=>{
        direction.subVectors(picture.position,camera.position).normalize();
        ray.set(camera.position,direction);
        return ray.intersectObjects(world.children,false).find(hit=>hit.object instanceof T.Mesh)?.object===picture;
      })?.picture ?? null;
      if (visible!==nearbyPicture) {
        nearbyPicture=visible;
        options.onNearby(visible?.userData.art ?? null,visible?.userData.placementId ?? '');
      }
    }
    const anchor=nearbyPicture && eye.distanceTo(nearbyPicture.position)<=photoHideDistance ?
      projectPhotoCorner(nearbyPicture) : null;
    options.onPhotoAnchor?.(anchor);
  }
  const textureLimit = touch.matches ? 12 : 24;
  const photoTextureDistance=20;
  const photoViewFrustum=new T.Frustum();
  const photoViewProjection=new T.Matrix4();
  function preparePhoto(texture          ) {
    const limit=Math.min(touch.matches?2048:3000,renderer.capabilities.maxTextureSize);
    const source=texture.image                    ;
    const dimension=Math.max(source.naturalWidth,source.naturalHeight);
    if (dimension>limit) {
      const reduced=document.createElement('canvas');
      reduced.width=Math.max(1,Math.round(source.naturalWidth*limit/dimension));
      reduced.height=Math.max(1,Math.round(source.naturalHeight*limit/dimension));
      const paint=reduced.getContext('2d') ;
      paint.imageSmoothingQuality='high';
      paint.drawImage(source,0,0,reduced.width,reduced.height);
      texture.image=reduced;
    }
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate=true;
    return texture;
  }
  if (options.openingImage) {
    const {assetId,image}=options.openingImage;
    textures.set('texture:'+assetId,{map:preparePhoto(new T.Texture(image))});
  }
  function loadPhoto(key       ,assetId       ,variant                    ) {
    const slot             ={map:null};
    textures.set(key,slot);
    loader.load(photoUrl(assetId,variant), (texture          ) => {
      if (disposed || textures.get(key)!==slot) { texture.dispose(); return; }
      slot.map=preparePhoto(texture);
    },undefined,()=>{if (!disposed && textures.get(key)===slot && variant==='texture') options.onTextureError();});
  }
  function updateResources(now       ) {
    if (now-lastUpdate < 200) return;
    lastUpdate = now;
    camera.updateMatrixWorld();
    const dist = (o                    ) => Math.hypot(position.x-o.x,position.z-o.z);
    photoViewFrustum.setFromProjectionMatrix(photoViewProjection.multiplyMatrices(
      camera.projectionMatrix,camera.matrixWorldInverse));
    const nearby=visibleArtwork.flatMap(pic=>{
      const distance=dist(pic.position);
      if (distance>photoTextureDistance) return [];
      pic.updateWorldMatrix(false,false);
      // Favor photos in view over nearer ones behind the visitor or facing away.
      const front=(camera.position.x-pic.position.x)*Math.sin(pic.rotation.y)+
        (camera.position.z-pic.position.z)*Math.cos(pic.rotation.y)>0;
      const inView=front && photoViewFrustum.intersectsObject(pic);
      const loaded=textures.get('texture:'+pic.userData.art.assetId)?.map;
      const score=distance+(inView?0:photoTextureDistance)-(loaded ? .75 : 0);
      return [{pic,distance,score}];
    }).sort((a,b)=>a.score-b.score).slice(0,textureLimit);
    const wanted=new Map                                                     ();
    const detailDistances=new Map               ();
    for (const {pic,distance} of nearby) {
      const {assetId}=pic.userData.art;
      wanted.set('texture:'+assetId,{assetId,variant:'texture'});
      if (options.editor || !textures.get('texture:'+assetId)?.map) continue;
      const retained=textures.has('display:'+assetId);
      if (distance>(retained?8.8:8)) continue;
      projection.copy(pic.position).project(camera);
      const center=Math.hypot(projection.x,projection.y);
      let visible=false;
      if (Math.abs(projection.z)<1 && center<1.08) {
        direction.subVectors(pic.position,camera.position).normalize();
        ray.set(camera.position,direction);
        visible=ray.intersectObjects(world.children,false).find(hit=>hit.object instanceof T.Mesh)?.object===pic;
      }
      if (!visible && (!retained || distance>5.8)) continue;
      const score=visible ? center*2.8+distance*.24-(retained?.4:0) : 12;
      detailDistances.set(assetId,Math.min(score,detailDistances.get(assetId)??Infinity));
    }
    const detail=[...detailDistances].sort((a,b)=>a[1]-b[1]).slice(0,touch.matches?1:2);
    for (const [assetId] of detail) {
      wanted.set('display:'+assetId,{assetId,variant:'display'});
    }
    for (const pic of visibleArtwork) {
      const {assetId}=pic.userData.art;
      const detailKey='display:'+assetId, baseKey='texture:'+assetId;
      const map=(wanted.has(detailKey) && textures.get(detailKey)?.map) ||
        (wanted.has(baseKey) && textures.get(baseKey)?.map) || null;
      if (pic.material.map!==map) {
        const usedMap=!!pic.material.map;
        pic.material.map=map;
        pic.material.color.set(map ? 0xffffff : far.color);
        if (usedMap!==!!map) pic.material.needsUpdate = true;
      }
    }
    for (const [key,slot] of textures) if (!wanted.has(key)) {
      slot.map?.dispose();
      textures.delete(key);
    }
    for (const [key,{assetId,variant}] of wanted) if (!textures.has(key)) loadPhoto(key,assetId,variant);
    if (!lightSlots.length) return;
    const nearest = [...lightCandidates].sort((a,b)=>dist(a.pt)-dist(b.pt));
    lightSlots.forEach((spot,i) => {
      const {surface,p} = nearest[i];
      const across = onSurface(surface,p.offset,p.side*(surface.thickness/2+1.5));
      spot.position.set(across.x,Math.min(sceneHeight-.08,surface.height-.08),across.z);
      const target = onSurface(surface,p.offset+Math.tan(data.appearance.spotAngle*Math.PI/180)*0.7,p.side*surface.thickness/2);
      spot.target.position.set(target.x,p.height,target.z);
      spot.target.updateMatrixWorld();
    });
  }

  const mouseLike = (event              ) => event.pointerType === 'mouse' || event.pointerType === 'pen';
  let drag                                                     = null;
  let hoverPoint                         =null;
  let lastHoverCheck=-Infinity;
  const cursorRay=new T.Vector2();
  const clearHover=()=>{
    if (options.editor) return;
    hoverPoint=null;
    canvas.classList.remove('over-artwork');
  };
  const cast=(x       ,y       )=>{
    ray.setFromCamera(cursorRay.set(x,y),camera);
    return ray.intersectObjects(world.children,false).find(contact=>contact.object instanceof T.Mesh);
  };
  const pointAt=(event             )=>{
    const bounds=canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    return {
      x:(event.clientX-bounds.left)/bounds.width*2-1,y:1-(event.clientY-bounds.top)/bounds.height*2,
      width:bounds.width,height:bounds.height
    };
  };
  function updateCaptionHints(now       ) {
    if (options.editor || now-lastHoverCheck<90) return;
    lastHoverCheck=now;
    camera.updateMatrixWorld();
    const hit=hoverPoint && cast(hoverPoint.x,hoverPoint.y);
    const hovered=hit && hit.object.userData.caption && hit.distance<=12 ? hit.object : null;
    const readable=hit && hit.distance<=introductionReadDistance && hit.object.userData.introduction;
    canvas.classList.toggle('over-artwork',!!hovered || !!readable);
    let reading=false;
    let nearest=2.35**2;
    let target                 ;
    const aim=new T.Vector2();
    for (const {tag,outline} of captionHints) {
      const distance=eye.distanceToSquared(tag.position);
      outline.visible=tag===hovered || distance<1.75**2;
      if (distance>=nearest) continue;
      projection.copy(tag.position).project(camera);
      if (Math.abs(projection.x)>.80 || Math.abs(projection.y)>.90 || Math.abs(projection.z)>=1) continue;
      nearest=distance;
      target=tag;
      aim.set(projection.x,projection.y);
    }
    if (target) reading=cast(aim.x,aim.y)?.object===target;
    updateCaptionQuality(now,reading);
  }
  const look = (dx       ,dy       ) => {
    if (dx || (options.editor && dy)) leaveArrival();
    yaw += dx*0.0027;
    if (dx) avatarHeading=yaw;
    if (options.editor) pitch = Math.min(1.35,Math.max(-1.35,pitch-dy*0.0027));
    putCamera();
  };
  const pointerDown = (event              ) => {
    if (!active || modal || background || event.button !== 0) return;
    clearHover();
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,distance:0};
    if (document.pointerLockElement !== canvas) canvas.setPointerCapture(event.pointerId);
  };
  const pointerMove = (event             ) => {
    if (!active || modal || background) return;
    if (document.pointerLockElement === canvas && mouseLike(event)) {
      look(event.movementX,event.movementY);
      return;
    }
    if (!drag) {
      if (!options.editor && event.pointerType==='mouse') hoverPoint=pointAt(event);
      return;
    }
    if (drag.id!==event.pointerId) return;
    const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
    drag.distance += Math.hypot(dx,dy);
    drag.x=event.clientX;
    drag.y=event.clientY;
    look(dx,dy);
  };
  const pick = (x       ,y       ,tolerance                     ) => {
    let hit=cast(x,y);
    const wall=hit?.object.userData.surfaceId;
    if (tolerance && wall && hit && !hit.object.userData.art && hit.distance<7) {
      const {x:padX,y:padY}=tolerance;
      for (const {dx,dy} of captionTouchSamples) {
        const edge=cast(x+dx*padX,y+dy*padY);
        if (edge?.object.userData.caption && edge.object.userData.surfaceId===wall && edge.distance<7) {hit=edge;break;}
      }
    }
    const intro                             =hit?.object.userData.introduction;
    if (hit && intro && hit.distance<=introductionReadDistance) {
      options.onIntroduction?.(intro);
      return true;
    }
    if (hit?.object.userData.art && (options.editor || hit.object.userData.caption) && hit.distance<=12) {
      options.onArt(hit.object.userData.art,hit.object.userData.placementId);
      return true;
    }
    return false;
  };
  const pointerUp = (event             ) => {
    if (!active || modal || drag?.id !== event.pointerId) return;
    const same = drag.distance < 6;
    drag = null;
    if (document.pointerLockElement===canvas) {
      if (same) pick(0,0);
      return;
    }
    const point=pointAt(event);
    if (!point) return;
    if (!options.editor && event.pointerType==='mouse') hoverPoint=point;
    if (same) pick(point.x,point.y,
      !options.editor && event.pointerType==='touch'?{x:32/point.width,y:32/point.height}:undefined);
  };
  const locked = () => {
    clearHover();
    options.onLock(document.pointerLockElement===canvas);
  };
  const down = (e              ) => {
    if (!active || modal || background || e.metaKey || e.ctrlKey ||
      !['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code) ||
      e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    keys.add(e.code);
  };
  const up = (e              ) => keys.delete(e.code);
  const blur = () => { keys.clear(); joystick={x:0,y:0}; };
  const cancel = () => { drag=null; };
  const resetInput=()=>{
    blur();
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    cancel();
    clearHover();
    options.onInputReset?.();
  };
  let portrait                  ;
  function updateProjection() {
    if (!options.editor) {
      const shortLandscape=portrait===false && canvas.clientHeight<=540;
      const standard=T.MathUtils.lerp(54,70,T.MathUtils.clamp((1.1-camera.aspect)/.65,0,1));
      camera.fov=thirdPerson ? standard : shortLandscape ? 76 : Math.max(68,standard);
    }
    camera.updateProjectionMatrix();
  }
  function positionOpening() {
    if (!openingPlacement || !thirdPerson || portrait===undefined) return;
    const first=data.placements.find(placement=>placement.id===openingPlacement);
    openingPlacement=undefined;
    if (first && jumpToArtwork(first.artId,first.id)) openingPose={position,yaw,pitch,target:arrivalFocus};
  }
  let renderScale=1;
  let nativeRatio=1;
  let captionQuality=false,lastReadableCaption=-Infinity;
  const captionHold=320;
  const applyRenderRatio=()=>renderer.setPixelRatio(nativeRatio*(captionQuality ? 1 : renderScale));
  let qualityWindow=0,qualityFrames=0,qualityElapsed=0,lastQualityChange=-Infinity;
  function updateCaptionQuality(now       ,reading        ) {
    if (reading) lastReadableCaption=now;
    const sharp=now-lastReadableCaption<captionHold;
    if (sharp===captionQuality) return;
    captionQuality=sharp;
    qualityWindow=qualityFrames=qualityElapsed=0;
    if (renderScale<1) applyRenderRatio();
  }
  function updateRenderQuality(now       ,frameMs       ) {
    if (options.editor || captionQuality || frameMs<=0 || frameMs>150) return;
    qualityWindow ||= now;
    qualityFrames++;
    qualityElapsed+=frameMs;
    if (now-qualityWindow<1200) return;
    const average=qualityElapsed/qualityFrames;
    qualityWindow=now;
    qualityElapsed=qualityFrames=0;
    const sinceChange=now-lastQualityChange;
    const minimum=Math.min(1,Math.max(touch.matches?.60:.67,.85/nativeRatio));
    const next=average>22 && sinceChange>=2600 ? Math.max(minimum,renderScale-.13) :
      average<17.4 && sinceChange>=6500 ? Math.min(1,renderScale+.09) : renderScale;
    if (next!==renderScale) {
      renderScale=next;
      lastQualityChange=now;
      applyRenderRatio();
    }
  }
  const resize = () => {
    const {clientWidth:w,clientHeight:h} = canvas;
    if (!w || !h) return;
    const nextPortrait=h>=w;
    if (!options.editor && portrait!==undefined && portrait!==nextPortrait) resetInput();
    portrait=nextPortrait;
    const pixelBudget=touch.matches?1_700_000:3_000_000;
    nativeRatio=Math.min(devicePixelRatio,touch.matches?2.25:2,Math.sqrt(pixelBudget/(w*h)));
    applyRenderRatio();
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    updateProjection();
    positionOpening();
    if (modal && !background && !contextLost && !options.editor) {
      putCamera();
      renderGallery();
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  canvas.addEventListener('pointerdown',pointerDown);
  canvas.addEventListener('pointermove',pointerMove);
  canvas.addEventListener('pointerup',pointerUp);
  canvas.addEventListener('pointercancel',cancel);
  canvas.addEventListener('pointerleave',clearHover);
  document.addEventListener('pointerlockchange',locked);
  window.addEventListener('keydown',down);
  window.addEventListener('keyup',up);
  window.addEventListener('blur',resetInput);
  let previous                 ;
  let fpsStamp=0;
  let nearTourEnd=false;
  function renderFrame(now       ) {
    const frameMs=now-(previous??now);
    const dt=Math.min(frameMs/1000,0.045);
    previous=now;
    if (active && !modal) {
      updateRenderQuality(now,frameMs);
      const previousPosition=position;
      const lateral = Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+joystick.x;
      const forward = Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))-joystick.y;
      const turn=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
      if (lateral || forward || turn) leaveArrival();
      yaw += turn*dt*1.9;
      const speed=dt*2.35/Math.max(1,Math.hypot(lateral,forward));
      if (lateral || forward) position=walk(position,{
        x:(Math.cos(yaw)*lateral+Math.sin(yaw)*forward)*speed,
        z:(Math.sin(yaw)*lateral-Math.cos(yaw)*forward)*speed
      },data.surfaces,bounds);
      const dx=position.x-previousPosition.x, dz=position.z-previousPosition.z;
      const distance=Math.hypot(dx,dz);
      if (thirdPerson) {
        if (distance>.0003) avatarHeading=Math.atan2(dx,-dz);
        else if (turn) avatarHeading=yaw;
        const heading=avatarHeading-avatarFacing;
        avatarFacing+=T.MathUtils.damp(0,Math.atan2(Math.sin(heading),Math.cos(heading)),12,dt);
        (model??fallback)?.step(dt,distance);
      }
      putCamera(dt);
      if (options.tourEnd) {
        const near=Math.hypot(position.x-options.tourEnd.x,position.z-options.tourEnd.z)<(nearTourEnd?1.35:1.1);
        if (near!==nearTourEnd) {
          nearTourEnd=near;
          options.onTourEnd?.(near);
        }
      }
    }
    if (!active && now-fpsStamp < 110) return;
    fpsStamp=now;
    updateResources(now);
    if (active && !modal) updateCaptionHints(now);
    renderGallery(now);
    updateNearby(now);
  }
  function syncAnimation() {
    previous=undefined;
    qualityWindow=qualityFrames=qualityElapsed=0;
    renderer.setAnimationLoop(background || contextLost || (modal && !options.editor)?null:renderFrame);
  }
  function visibility(event      ) {
    if (event.type==='pagehide') pageHidden=true;
    if (event.type==='pageshow') pageHidden=false;
    const next=pageHidden || !!document.hidden;
    if (background===next) return;
    background=next;
    resetInput();
    clearNearby();
    if (!background) resize();
    syncAnimation();
  }
  function loseContext(event      ) {
    event.preventDefault();
    contextLost=true;
    resetInput();
    clearNearby();
    syncAnimation();
    options.onContextLoss?.(true);
  }
  function restoreContext() {
    contextLost=false;
    if (sunlight?.castShadow) renderer.shadowMap.needsUpdate=true;
    if (!background) resize();
    syncAnimation();
    options.onContextLoss?.(false);
  }
  if (!options.editor) {
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',visibility);
    window.addEventListener('pageshow',visibility);
    canvas.addEventListener('webglcontextlost',loseContext);
    canvas.addEventListener('webglcontextrestored',restoreContext);
  }
  syncAnimation();
  return {
    enable(value        ) {
      active=value;
      if (!value) {
        resetInput();
        clearNearby();
      }
    },
    pause(value        ) {
      if (modal===value) return;
      modal=value;
      if (value) {
        resetInput();
        clearNearby();
        if (document.pointerLockElement===canvas) document.exitPointerLock();
      }
      if (!options.editor) {
        if (value && !background && !contextLost && !fpsStamp) renderGallery();
        syncAnimation();
      }
    },
    lock() {
      if (matchMedia('(pointer:coarse)').matches || !canvas.requestPointerLock) return;
      try { canvas.requestPointerLock()?.catch?.(()=>{}); } catch { /* Drag controls remain available. */ }
    },
    stick(x       ,y       ) {
      const magnitude=Math.hypot(x,y);
      const intensity=T.MathUtils.clamp((magnitude-.1)/.9,0,1)**1.4;
      const gain=options.editor?1:magnitude?intensity/magnitude:0;
      joystick={x:x*gain,y:y*gain};
    },
    setThirdPerson(value        ) {
      if (options.editor || thirdPerson===value) return;
      if (value && !avatar) {
        avatar=new T.Group();
        const shadow=visitorShadowTexture();
        ownedTextures.add(shadow);
        const contactShadow=new T.Mesh(new T.PlaneGeometry(.74,.62),new T.MeshBasicMaterial({
          color:0x242622,map:shadow,transparent:true,opacity:.31,depthWrite:false,toneMapped:false
        }));
        contactShadow.position.y=.004;
        contactShadow.rotation.x=-Math.PI/2;
        avatar.add(contactShadow);
        world.add(avatar);
        const visitor=avatar;
        loadVisitorModel().then(loaded=>{
          if (disposed) {loaded.dispose();return;}
          model=loaded;
          visitor.add(loaded.group);
        }).catch(()=>{
          if (disposed) return;
          fallback=makeVisitorAvatar();
          visitor.add(fallback.group);
        });
      }
      thirdPerson=value;
      updateProjection();
      avatarFacing=yaw;
      avatarHeading=yaw;
      followDistance=1;
      showAvatar=true;
      clearNearby();
      positionOpening();
      putCamera(0,true);
    },
    openNearbyPhoto(placementId        ) {
      if (!active || modal || background || contextLost) return;
      updateNearby(performance.now(),true);
      if (!nearbyPicture || (placementId && nearbyPicture.userData.placementId!==placementId)) return;
      const {art,placementId:id}=nearbyPicture.userData;
      options.onPhoto?.(art,id);
    },
    jumpToArtwork,
    jumpToDoor(door               ) {
      if (collides(door,data.surfaces)) return false;
      restorePose({x:door.x,z:door.z},T.MathUtils.degToRad(door.yaw));
      return true;
    },
    reset() { restorePose(openingPose.position,openingPose.yaw,openingPose.pitch,openingPose.target); },
    dispose() {
      disposed=true;
      model?.dispose();
      renderer.setAnimationLoop(null);
      observer.disconnect();
      window.removeEventListener('keydown',down);
      window.removeEventListener('keyup',up);
      window.removeEventListener('blur',resetInput);
      window.removeEventListener('pagehide',visibility);
      window.removeEventListener('pageshow',visibility);
      document.removeEventListener('visibilitychange',visibility);
      document.removeEventListener('pointerlockchange',locked);
      canvas.removeEventListener('pointerdown',pointerDown);
      canvas.removeEventListener('pointermove',pointerMove);
      canvas.removeEventListener('pointerup',pointerUp);
      canvas.removeEventListener('pointercancel',cancel);
      canvas.removeEventListener('pointerleave',clearHover);
      canvas.removeEventListener('webglcontextlost',loseContext);
      canvas.removeEventListener('webglcontextrestored',restoreContext);
      courtyardAssets.abort();
      sunlight?.shadow.dispose();
      clearHover();
      if (document.pointerLockElement===canvas) document.exitPointerLock();
      for (const slot of textures.values()) slot.map?.dispose();
      for (const tex of ownedTextures) tex.dispose();
      const materials = new Set            ([white,floor,ceiling,frame,far]);
      const geometries = new Set                  ();
      world.traverse((obj       ) => {
        if (obj instanceof T.InstancedMesh) obj.dispose();
        if (obj.geometry) geometries.add(obj.geometry);
        if (obj.material) materials.add(obj.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      renderer.dispose();
    }
  };
}
