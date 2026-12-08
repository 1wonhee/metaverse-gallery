import {createElement as h, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
                                                                              
import {collides,exhibitionIntroduction,exhibitionVestibule,exhibitionWallCopy,length,onSurface} from './scene.js';
import {mountGallery,photoUrl} from './three-gallery.js';
                                                                       
import {visitorRooms} from './visitor-rooms.js';
import {browserFullscreen} from './browser-fullscreen.js';
export {h,useEffect,useRef,useState};

export async function request(path       , method='GET', body         ) {
  const file = body instanceof FormData;
  const response = await fetch(path,{method,
    ...(body===undefined ? {} : file ? {body} : {headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  });
  if (!response.ok) {
    const data = await response.json().catch(()=>({}));
    throw new Error(data.error ?? '요청을 처리하지 못했습니다.');
  }
  return response.json();
}

export function Logo({href='/'}               ) {
  return h('a',{href,className:'brand','aria-label':'메타버스 갤러리 홈'},
    h('span',{className:'brand-mark','aria-hidden':true},h('i'),h('i'),h('i')),
    h('span',null,'메타버스 갤러리')
  );
}

export function Loading() {
  return h('main',{className:'loading',role:'status'},'전시를 불러오는 중입니다.');
}

function warmPhoto(url       ,signal            ) {
  return new Promise                       (resolve=>{
    const image=new Image();
    const finish=(result                      )=>{
      clearTimeout(timeout);
      signal.removeEventListener('abort',cancel);
      image.onload=image.onerror=null;
      resolve(result);
    };
    const cancel=()=>finish(null);
    const timeout=setTimeout(cancel,1200);
    signal.addEventListener('abort',cancel,{once:true});
    image.crossOrigin='anonymous';
    image.fetchPriority='high';
    image.onload=()=>{if (image.decode) image.decode().then(()=>finish(image),()=>finish(image)); else finish(image);};
    image.onerror=cancel;
    image.src=url;
  });
}

function WorkImage({art}          ) {
  const [failed,setFailed] = useState(false);
  const [retry,setRetry]=useState('');
  const image=useRef                       (null);
  const retryButton=useRef                        (null);
  const returnFocus=useRef(false);
  useLayoutEffect(()=>{
    if (returnFocus.current) {
      (failed?retryButton.current:image.current)?.focus({preventScroll:true});
      returnFocus.current=false;
    }
  },[failed,retry]);
  return failed ? h('div',{className:'work-image-error'},
    h('p',{role:'alert'},'이미지를 불러오지 못했습니다.'),
    h('button',{ref:retryButton,type:'button',onClick:(event           )=>{
      returnFocus.current=document.activeElement===event.currentTarget;
      setRetry('?retry='+Date.now());
      setFailed(false);
    }},'다시 불러오기')) :
    h('img',{ref:image,tabIndex:-1,src:photoUrl(art.assetId)+retry,alt:art.title,width:art.pixelWidth,height:art.pixelHeight,
      draggable:false,onError:()=>{
        returnFocus.current=document.activeElement===image.current;
        setFailed(true);
      }});
}

                                                                              

function WorkDialog({art,index,total,onStep,onClose,listOrigin,photoOnly=false}  
                                                                                                                            
 ) {
  const ref = useRef                        (null);
  const detail = useRef                     (null);
  const copy = useRef                     (null);
  const picture=useRef                     (null);
  const [closing,setClosing]=useState(false);
  const closeTimer=useRef                                    (null);
  const [zoomed,setZoomed]=useState(false);
  const zoomCenter=useRef({x:.5,y:.5});
  const factor=useRef(1);
  const fingers=useRef(new Map                            ());
  const pinch=useRef                                                       (null);
  const gesture=useRef                                                           (null);
  const lastTap=useRef                                      (null);
  const usedPinch=useRef(false);
  const canBrowse=!photoOnly && total>1 && index>=0;
  useEffect(() => {
    const dialog = ref.current;
    const trigger = listOrigin?.button??document.activeElement;
    dialog?.showModal();
    return () => {
      if (closeTimer.current!==null) clearTimeout(closeTimer.current);
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({preventScroll:true});
      if (listOrigin?.panel.isConnected) listOrigin.panel.scrollTop=listOrigin.scrollTop;
    };
  },[]);
  const finishClose=()=>{
    if (closeTimer.current===null) return;
    clearTimeout(closeTimer.current);
    closeTimer.current=null;
    onClose();
  };
  const requestClose=()=>{
    if (closeTimer.current!==null) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {onClose();return;}
    closeTimer.current=setTimeout(finishClose,200);
    setClosing(true);
  };
  useEffect(()=>{
    if (detail.current) detail.current.scrollTop=0;
    if (copy.current) copy.current.scrollTop=0;
  },[index]);
  const setScale=(next       ,at                                         )=>{
    const stage=picture.current;
    const image=stage?.querySelector('img');
    if (!stage || !image) return;
    const bounds=stage.getBoundingClientRect(), photo=image.getBoundingClientRect();
    const x=at?.x??bounds.left+bounds.width/2, y=at?.y??bounds.top+bounds.height/2;
    const clamp=(n       )=>Math.min(1,Math.max(0,n));
    const u=clamp(at?.u??(x-photo.left)/photo.width);
    const v=clamp(at?.v??(y-photo.top)/photo.height);
    factor.current=Math.max(1,Math.min(4,next));
    const enlarged=factor.current>1.01;
    stage.classList.toggle('is-zoomed',enlarged);
    setZoomed(enlarged);
    const fit=Math.min(stage.clientWidth/art.pixelWidth,stage.clientHeight/art.pixelHeight)*factor.current;
    stage.style.setProperty('--zoom-width',Math.round(art.pixelWidth*fit)+'px');
    stage.style.setProperty('--zoom-height',Math.round(art.pixelHeight*fit)+'px');
    const resized=image.getBoundingClientRect();
    stage.scrollTo(enlarged?stage.scrollLeft+resized.left+u*resized.width-x:0,
      enlarged?stage.scrollTop+resized.top+v*resized.height-y:0);
  };
  useLayoutEffect(()=>{
    const stage=picture.current;
    if (!stage) return;
    const observer=new ResizeObserver(()=>{
      setScale(factor.current,{x:stage.getBoundingClientRect().left+stage.clientWidth/2,
        y:stage.getBoundingClientRect().top+stage.clientHeight/2,u:zoomCenter.current.x,v:zoomCenter.current.y});
    });
    observer.observe(stage);
    return ()=>observer.disconnect();
  },[index,art.pixelWidth,art.pixelHeight]);
  const browse=(step     )=>{
    if (index+step<0 || index+step>=total) return;
    setScale(1);
    lastTap.current=null;
    onStep(step);
  };
  const pair=()=>{
    const [a,b]=fingers.current.values();
    return a && b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)} : null;
  };
  const startGesture=(event             )=>{
    const stage=picture.current, image=stage?.querySelector('img');
    if (!stage || !image || !(event.target instanceof HTMLImageElement) || event.button!==0 || fingers.current.size>=2) return;
    stage.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (fingers.current.size===1) {
      usedPinch.current=false;
      gesture.current={id:event.pointerId,x:event.clientX,y:event.clientY,left:stage.scrollLeft,top:stage.scrollTop};
    }
    const points=pair();
    if (points) {
      const rect=image.getBoundingClientRect();
      pinch.current={distance:Math.max(1,points.distance),scale:factor.current,
        u:(points.x-rect.left)/rect.width,v:(points.y-rect.top)/rect.height};
      usedPinch.current=true;
      lastTap.current=null;
    }
  };
  const moveGesture=(event             )=>{
    if (!fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const points=pair(), initial=pinch.current;
    if (points && initial) {
      setScale(initial.scale*points.distance/initial.distance,{x:points.x,y:points.y,u:initial.u,v:initial.v});
      return;
    }
    const stage=picture.current, start=gesture.current;
    if (stage && start?.id===event.pointerId && factor.current>1.01) {
      stage.scrollTo(start.left+start.x-event.clientX,start.top+start.y-event.clientY);
    }
  };
  const endGesture=(event             ,cancelled=false)=>{
    if (!fingers.current.delete(event.pointerId)) return;
    const start=gesture.current;
    pinch.current=null;
    gesture.current=null;
    const [remaining]=fingers.current.entries();
    const stage=picture.current;
    if (remaining && stage) gesture.current={id:remaining[0],...remaining[1],left:stage.scrollLeft,top:stage.scrollTop};
    if (cancelled || usedPinch.current || start?.id!==event.pointerId || event.pointerType!=='touch') return;
    const x=event.clientX, y=event.clientY;
    const dx=x-start.x, dy=y-start.y;
    if (!zoomed && canBrowse && Math.abs(dx)>=48 && Math.abs(dx)>Math.abs(dy)*1.5) browse(dx<0?1:-1);
    if (Math.hypot(dx,dy)>10) {lastTap.current=null;return;}
    const prior=lastTap.current, time=performance.now();
    if (prior && time-prior.time<320 && Math.hypot(x-prior.x,y-prior.y)<30) {
      setScale(zoomed?1:2,{x,y});
      lastTap.current=null;
    } else lastTap.current={x,y,time};
  };
  return h('dialog',{ref,className:photoOnly?'work-dialog photo-only':'work-dialog',
    'data-closing':closing?true:undefined,
    onCancel:(event      )=>{event.preventDefault();requestClose();},
    'aria-labelledby':photoOnly?undefined:'work-title','aria-label':photoOnly?art.title:undefined,
    onClick:(event           )=>{if(event.target===ref.current)requestClose();},
    onAnimationEnd:(event               )=>{
      if (event.target===ref.current && event.animationName==='work-fade-out') finishClose();
    },
    onKeyDown:(event              )=>{
      if (closing) {event.preventDefault();return;}
      if (!canBrowse || zoomed || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        (event.key!=='ArrowLeft' && event.key!=='ArrowRight')) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) browse(event.key==='ArrowLeft'?-1:1);
    }},
    h('header',{className:'work-toolbar'},
      h('button',{type:'button',className:'work-zoom','aria-label':'사진 2배 확대','aria-pressed':zoomed,
        'aria-controls':'work-image-view',title:zoomed?'맞춰 보기':'2배 확대',
        onClick:()=>setScale(zoomed?1:2)},h(ViewerIcon,{name:zoomed?'zoomOut':'zoomIn'})),
      canBrowse && h('nav',{className:'work-navigation','aria-label':'작품 이동'},
        h('button',{type:'button','aria-label':'이전 작품','aria-disabled':index===0,onClick:()=>browse(-1)},
          h(ViewerIcon,{name:'previous'})),
        h('span',{className:'work-position',role:'status','aria-atomic':true},`${index+1} / ${total}`),
        h('button',{type:'button','aria-label':'다음 작품','aria-disabled':index===total-1,onClick:()=>browse(1)},
          h(ViewerIcon,{name:'next'}))),
      h('button',{type:'button',className:'work-close',autoFocus:true,onClick:requestClose,
        'aria-label':'작품 감상 닫기'},h(ViewerIcon,{name:'close'}))),
    h('div',{className:'work-detail',ref:detail},
      h('div',{className:`work-picture${canBrowse && !zoomed?' swipeable':''}`},
        h('div',{id:'work-image-view',className:`work-image-view${zoomed?' is-zoomed':''}`,ref:picture,
          role:zoomed?'region':undefined,'aria-label':zoomed?'확대한 사진':undefined,tabIndex:zoomed?0:undefined,
          onScroll:()=>{
            const stage=picture.current;
            const image=stage?.querySelector('img');
            if (factor.current<=1.01 || !stage || !image) return;
            const bounds=stage.getBoundingClientRect(), rect=image.getBoundingClientRect();
            zoomCenter.current={x:(bounds.left+bounds.width/2-rect.left)/rect.width,
              y:(bounds.top+bounds.height/2-rect.top)/rect.height};
          },
          onDoubleClick:(event           )=>{
            if (event.target instanceof HTMLImageElement && !matchMedia('(pointer:coarse)').matches) {
              setScale(zoomed?1:2,{x:event.clientX,y:event.clientY});
            }
          },
          onPointerDown:startGesture,onPointerMove:moveGesture,onPointerUp:endGesture,
          onLostPointerCapture:(event             )=>endGesture(event,true),
          onPointerCancel:(event             )=>endGesture(event,true)},h(WorkImage,{key:art.assetId,art}))),
      !photoOnly && h('div',{className:'work-copy',ref:copy},
        h('h2',{id:'work-title'},art.title),
        art.artist && h('p',{className:'work-artist'},art.artist),
        art.description && h('p',{className:'work-description'},art.description)
      )
    )
  );
}

function CaptionDialog({art,onClose}                           ) {
  const ref=useRef                        (null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog?.showModal();
    return ()=>dialog?.close();
  },[]);
  return h('dialog',{ref,className:'caption-dialog','aria-labelledby':'caption-title',
    onCancel:(event      )=>{event.preventDefault();onClose();},
    onClick:(event           )=>{if (event.target===ref.current) onClose();}},
    h('div',{className:'caption-content'},
      h('button',{type:'button',className:'caption-close','aria-label':'작품 설명 닫기',onClick:onClose},
        h(ViewerIcon,{name:'close'})),
      h('h2',{id:'caption-title'},art.title),
      art.description && h('p',null,art.description)));
}

function IntroductionDialog({scene,introduction,onClose}                                                               ) {
  const ref=useRef                        (null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog?.showModal();
    return ()=>dialog?.close();
  },[]);
  const exhibition=introduction==='exhibition';
  const intro=exhibition?exhibitionWallCopy(scene):null;
  return h('dialog',{ref,className:'caption-dialog exhibition-intro-dialog','aria-labelledby':'exhibition-intro-title',
    onCancel:(event      )=>{event.preventDefault();onClose();},
    onClick:(event           )=>{if (event.target===ref.current) onClose();}},
    h('div',{className:'caption-content'},
      h('button',{type:'button',className:'caption-close','aria-label':'서문 닫기',onClick:onClose},h(ViewerIcon,{name:'close'})),
      h('h2',{id:'exhibition-intro-title'},exhibition?(intro?.title??scene.title):introduction.artist.trim()||'작가 서문'),
      intro ? [
        intro.subtitle && h('p',{key:'subtitle',className:'exhibition-intro-subtitle',lang:'en'},intro.subtitle),
        intro.artists && h('p',{key:'artists',className:'exhibition-intro-artists'},intro.artists),
        ...intro.paragraphs.map((paragraph,i)=>h('p',{key:i},paragraph)),
        intro.coda && h('p',{key:'coda',className:'exhibition-intro-coda',lang:'en'},intro.coda)
      ] : !exhibition && introduction.text.trim() && h('p',null,introduction.text)));
}

                                                                                           
                                           
                                                       

export function Viewport({scene,started,setStarted,artOpen,onArt,onPhoto,editor=false,onFailure,navigation,overlay,openingPlacement,openingImage,tourEnd,vestibule,onIntroduction}  
                                                                                
                                                                                                                                   
                                              
                                                                      
                           
                                                        
                 
                                                    
                                                   
 ) {
  const canvas = useRef                        (null);
  const gallery = useRef                                      (null);
  const handlers=useRef({onArt,onPhoto,onIntroduction});
  handlers.current={onArt,onPhoto,onIntroduction};
  const photoAnchor=useRef                     (null);
  const [failed,setFailed]=useState(false);
  const [textureError,setTextureError]=useState(false);
  const [contextLost,setContextLost]=useState(false);
  const [locked,setLocked]=useState(false);
  const [thirdPerson,setThirdPerson]=useState(!editor);
  const [stick,setStick]=useState({x:0,y:0});
  const [nearby,setNearby]=useState               (null);
  const [nearTourEnd,setNearTourEnd]=useState(false);
  const stickContact=useRef                                                                     (null);
  const joystickTaught=useRef(false);
  const [joystickHint,setJoystickHint]=useState(false);
  useEffect(()=>{
    if (!joystickHint) return;
    const timeout=setTimeout(()=>setJoystickHint(false),2800);
    return ()=>clearTimeout(timeout);
  },[joystickHint]);
  const resetStick=()=>{
    const contact=stickContact.current;
    stickContact.current=null;
    gallery.current?.stick(0,0);
    setStick(current=>current.x || current.y?{x:0,y:0}:current);
    if (contact?.source==='pointer' && contact.control.hasPointerCapture(contact.id)) {
      try { contact.control.releasePointerCapture(contact.id); } catch { /* The contact may have ended. */ }
    }
  };
  useEffect(() => {
    try {
      if (!canvas.current) return;
      gallery.current=mountGallery(canvas.current,scene,{editor,openingPlacement,openingImage,tourEnd,vestibule,onTourEnd:setNearTourEnd,
        onIntroduction:onIntroduction ? intro=>handlers.current.onIntroduction?.(intro) : undefined,
        onArt:(art,key)=>handlers.current.onArt(art,key),onPhoto:(art,key)=>handlers.current.onPhoto?.(art,key),
        onNearby:editor?undefined:(art,placementId)=>setNearby(art?{art,placementId}:null),
        onPhotoAnchor:editor?undefined:anchor=>{
          const target=photoAnchor.current;
          if (!target) return;
          target.style.visibility=anchor?'visible':'hidden';
          if (!anchor) return;
          target.toggleAttribute('data-compact',anchor.compact);
          target.style.setProperty('--photo-x',anchor.x+'%');
          target.style.setProperty('--photo-y',anchor.y+'%');
        },
        onLock:setLocked,onContextLoss:setContextLost,onTextureError:()=>setTextureError(true),onInputReset:resetStick});
      gallery.current.enable(started);
      gallery.current.pause(!!artOpen);
      gallery.current.setThirdPerson(thirdPerson);
      if (navigation) navigation.current=gallery.current;
      if (!editor && started) canvas.current.focus({preventScroll:true});
    } catch {
      setFailed(true);
      onFailure?.(true);
    }
    return () => {
      if (navigation) navigation.current=null;
      gallery.current?.dispose();
      gallery.current=null;
    };
  },[scene,editor,navigation,openingPlacement,openingImage,tourEnd,vestibule,!!onIntroduction]);
  useEffect(()=>gallery.current?.enable(started),[started]);
  useEffect(()=>gallery.current?.pause(!!artOpen),[artOpen]);
  useEffect(()=>gallery.current?.setThirdPerson(thirdPerson),[thirdPerson]);
  useEffect(()=>{
    if (editor || failed || !started || artOpen) return;
    const shortcut=(event              )=>{
      if (event.code==='KeyV' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) {
        setThirdPerson(value=>!value);
      }
    };
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  },[editor,failed,started,artOpen]);

  function moveStick(control                  ,clientX       ,clientY       ) {
    const rect=control.getBoundingClientRect();
    if (!rect.width || !rect.height) {resetStick();return;}
    const offsetX=(clientX-rect.left-rect.width/2)/(rect.width*.45);
    const offsetY=(clientY-rect.top-rect.height/2)/(rect.height*.45);
    const size=Math.max(1,Math.hypot(offsetX,offsetY));
    const x=offsetX/size,y=offsetY/size;
    setStick({x,y});
    gallery.current?.stick(x,y);
  }
  useEffect(()=>{
    if (failed || !started || artOpen) return;
    const pointerMove=(event             )=>{
      const contact=stickContact.current;
      if (contact?.source!=='pointer' || contact.id!==event.pointerId) return;
      if (event.pointerType!=='touch' && event.buttons===0) {resetStick();return;}
      moveStick(contact.control,event.clientX,event.clientY);
    };
    const pointerEnd=(event             )=>{
      const contact=stickContact.current;
      if (contact?.source==='pointer' && contact.id===event.pointerId) resetStick();
    };
    const touchMove=(event           )=>{
      const contact=stickContact.current;
      if (contact?.source!=='touch') return;
      const touch=Array.from(event.touches).find(touch=>touch.identifier===contact.id);
      if (touch) moveStick(contact.control,touch.clientX,touch.clientY);
      else resetStick();
    };
    const touchEnd=(event           )=>{
      const contact=stickContact.current;
      if (contact?.source==='touch' && !Array.from(event.touches).some(touch=>touch.identifier===contact.id)) resetStick();
    };
    // Listen above the button so release is handled even when capture is lost or the finger leaves it.
    window.addEventListener('pointermove',pointerMove,true);
    window.addEventListener('pointerup',pointerEnd,true);
    window.addEventListener('pointercancel',pointerEnd,true);
    window.addEventListener('lostpointercapture',pointerEnd,true);
    window.addEventListener('touchmove',touchMove,{capture:true,passive:true});
    window.addEventListener('touchend',touchEnd,true);
    window.addEventListener('touchcancel',touchEnd,true);
    return ()=>{
      window.removeEventListener('pointermove',pointerMove,true);
      window.removeEventListener('pointerup',pointerEnd,true);
      window.removeEventListener('pointercancel',pointerEnd,true);
      window.removeEventListener('lostpointercapture',pointerEnd,true);
      window.removeEventListener('touchmove',touchMove,true);
      window.removeEventListener('touchend',touchEnd,true);
      window.removeEventListener('touchcancel',touchEnd,true);
      resetStick();
    };
  },[failed,started,artOpen]);

  function teachTouchMovement() {
    if (editor || joystickTaught.current) return;
    joystickTaught.current=true;
    setJoystickHint(true);
  }
  function startStickTouch(event           ) {
    if (stickContact.current) return;
    const touch=event.changedTouches[0];
    if (!touch) return;
    const control=event.currentTarget                     ;
    stickContact.current={control,id:touch.identifier,source:'touch'};
    teachTouchMovement();
    moveStick(control,touch.clientX,touch.clientY);
  }
  function startStickPointer(event             ) {
    if (stickContact.current || event.button!==0 || (event.pointerType==='touch' && 'ontouchstart' in window)) return;
    const control=event.currentTarget                     ;
    stickContact.current={control,id:event.pointerId,source:'pointer'};
    try { control.setPointerCapture(event.pointerId); } catch { /* Window listeners handle this contact. */ }
    if (event.pointerType==='touch') teachTouchMovement();
    moveStick(control,event.clientX,event.clientY);
  }
  const start = () => {
    setStarted(true);
    gallery.current?.enable(true);
    gallery.current?.lock();
    canvas.current?.focus({preventScroll:true});
  };
  return h('div',{className:`viewport ${started?'walking':''} ${editor?'editor-viewport':''}`},
    h('canvas',{ref:canvas,tabIndex:0,'aria-label':'3D 전시 공간',onKeyDown:(event              )=>{
      if (!editor && !event.repeat && event.key==='Enter' && nearby && !artOpen) {
        event.preventDefault();
        gallery.current?.openNearbyPhoto(nearby.placementId);
      }
    }}),
    failed && h('div',{className:'webgl-message',role:'status'},h('strong',null,'이 기기에서 3D 화면을 열 수 없습니다.'),
      h('p',null,editor?'2D 평면도로 공간을 편집할 수 있습니다.':'작품 목록에서 사진을 감상할 수 있습니다.')),
    !failed && started && locked && h('span',{className:'reticle','aria-hidden':true}),
    !failed && started && h('div',{className:'viewport-tools'},
      !locked && h('button',{className:'mouse-only',onClick:start},'마우스 시점'),
      !editor && h('button',{type:'button',className:'perspective-toggle','aria-label':'3인칭 시점',
        'aria-pressed':thirdPerson,'aria-keyshortcuts':'V',title:thirdPerson?'1인칭으로 전환 (V)':'3인칭으로 전환 (V)',
        onClick:()=>setThirdPerson(value=>!value)},h(ViewerIcon,{name:'eye'})),
      editor && h('button',{onClick:()=>gallery.current?.reset()},'처음 위치')
    ),
    !failed && started && !artOpen && h('button',{className:'joystick','aria-label':'터치 이동',
      onPointerDown:startStickPointer,onTouchStart:startStickTouch},
      h('span',{style:{transform:`translate(${stick.x*23}px,${stick.y*23}px)`}})),
    !failed && started && !artOpen && joystickHint && h('p',{className:'joystick-hint',role:'status'},
      '화면을 좌우로 밀어 둘러보세요.'),
    !editor && h('div',{className:'nearby-work',ref:photoAnchor},
      !failed && started && !artOpen && nearby && h('button',{type:'button',className:'nearby-work-button','aria-haspopup':'dialog',
        'aria-label':nearby.art.title+' 크게 보기',onClick:()=>gallery.current?.openNearbyPhoto(nearby.placementId)},
        '크게 보기',h(ViewerIcon,{name:'expand'}))),
    started && !failed && !artOpen && !nearby && nearTourEnd && h('button',{type:'button',className:'tour-end',
      onClick:()=>setStarted(false)},'관람 마치기'),
    (contextLost || textureError) && h('span',{role:'status',className:'texture-note'},
      contextLost?'3D 화면을 복구하는 중입니다.':'일부 작품 이미지를 불러오지 못했습니다.'),
    overlay
  );
}

const viewerIcon={
  menu:'M4 6h16 M4 12h16 M4 18h16',
  eye:'M2 12s3.4-5 10-5 10 5 10 5-3.4 5-10 5-10-5-10-5Z M14.4 12a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0Z',
  expand:'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5',
  contract:'M3 8h5V3 M21 8h-5V3 M8 21v-5H3 M16 21v-5h5',
  help:'M9.1 8a2.95 2.95 0 0 1 5.9 0c0 2-3 2.5-3 4.7M12 16.9h.01 M22 12a10 10 0 1 1-20 0a10 10 0 0 1 20 0Z',
  exit:'M10 3H4v18h6m5-9H8m7 0 3-3m-3 3 3 3m3-3h-3',
  previous:'m14 6-6 6 6 6',
  next:'m10 6 6 6-6 6',
  close:'m6 6 12 12 M18 6 6 18',
  zoomIn:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 5 5M7 10h6m-3-3v6',
  zoomOut:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 5 5M7 10h6',
  go:'M4 12h15m-6-6 6 6-6 6',
  speaker:'M3 9h4l5-4v14l-5-4H3z M16 9c2 2 2 4 0 6m2-9c4 3 4 9 0 12',
  speakerOff:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
};

function ViewerIcon({name}                               ) {
  return h('svg',{viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor',
    strokeWidth:1.65,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
    h('path',{d:viewerIcon[name]}));
}

function SoundtrackControls({tracks,origin,open,toggle}  
                                                                    
 ) {
  const media=useRef                       (null);
  const graph=useRef                                           (null);
  const index=useRef(0);
  const [trackIndex,setTrackIndex]=useState(0);
  const [volume,setVolume]=useState(25);
  const [playing,setPlaying]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const audio=media.current;
    return ()=>{
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      void graph.current?.context.close().catch(()=>{});
    };
  },[]);
  const playTrack=(next       )=>{
    const audio=media.current;
    if (!audio) return;
    const track=tracks[next];
    index.current=next;
    setTrackIndex(next);
    setNotice('');
    if (!graph.current && typeof AudioContext==='function') {
      try {
        const context=new AudioContext();
        const gain=context.createGain();
        gain.gain.value=volume/100;
        context.createMediaElementSource(audio).connect(gain).connect(context.destination);
        graph.current={context,gain};
      } catch {
        // Keep the native media controls available if the audio graph cannot start.
      }
    }
    audio.volume=graph.current?1:volume/100;
    const url=new URL('/api/audio/'+encodeURIComponent(track.id),origin??location.origin).href;
    if (audio.src!==url) audio.src=url;
    else if (audio.error) audio.load();
    const context=graph.current?.context;
    const audible=context&&context.state!=='running'?context.resume():Promise.resolve();
    void Promise.all([audible,audio.play()]).catch(error=>{
      if (error?.name!=='AbortError') setNotice('BGM을 재생하지 못했습니다. 재생을 다시 눌러 주세요.');
    });
  };
  return h('div',{className:'viewer-soundtrack'},
    h('button',{type:'button',className:'viewer-icon','aria-label':'배경음악 설정','aria-expanded':open,
      'aria-controls':'viewer-soundtrack-panel',title:'배경음악 설정',onClick:toggle},
      h(ViewerIcon,{name:playing&&volume?'speaker':'speakerOff'})),
    h('audio',{ref:media,preload:'none',crossOrigin:'anonymous',loop:tracks.length===1,
      onPlaying:()=>setPlaying(true),onPause:()=>setPlaying(false),
      onEnded:()=>playTrack((index.current+1)%tracks.length),
      onError:()=>{setPlaying(false);setNotice('BGM 파일을 재생하지 못했습니다.');}}),
    h('aside',{id:'viewer-soundtrack-panel',className:'viewer-panel viewer-soundtrack-panel',hidden:!open,
      'aria-labelledby':'viewer-soundtrack-title'},
      h('h2',{id:'viewer-soundtrack-title'},'배경음악'),
      h('p',{className:'viewer-soundtrack-track'},tracks[trackIndex]?.title),
      h('label',{className:'viewer-volume'},'볼륨',
        h('input',{type:'range',min:0,max:100,step:1,value:volume,'aria-label':'BGM 볼륨',onChange:(event      )=>{
          const value=(event.target                    ).valueAsNumber;
          setVolume(value);
          const player=graph.current;
          if (player) player.gain.gain.setTargetAtTime(value/100,player.context.currentTime,.035);
          else if (media.current) media.current.volume=value/100;
        }}),h('output',null,volume+'%')),
      h('div',{className:'viewer-soundtrack-actions'},
        h('button',{type:'button',className:'quiet',onClick:()=>{
          if (media.current&&!media.current.paused) media.current.pause();
          else playTrack(index.current);
        }},playing?'일시정지':'재생'),
        tracks.length>1&&h('button',{type:'button',className:'quiet',
          onClick:()=>playTrack((index.current+1)%tracks.length)},'다음 곡')),
      notice&&h('p',{className:'viewer-navigation-notice',role:'status'},notice)));
}

                                         

export function Viewer({scene,kind,onBack,showStudio=true,audioOrigin}  
                                                                                                   
 ) {
  const [started,setStarted]=useState(false);
  const [preparing,setPreparing]=useState(false);
  const entryTask=useRef                                                                        (null);
  const openingImage=useRef                                                   (undefined);
  const [detail,setDetail]=useState             (null);
  const [introduction,setIntroduction]=useState                         (null);
  const [selectedPlacement,setSelectedPlacement]=useState             (null);
  const [noWebGL,setNoWebGL]=useState(false);
  const [sidePanel,setSidePanel]=useState            (null);
  const [fullscreen,setFullscreen]=useState(false);
  const [fullscreenNotice,setFullscreenNotice]=useState(false);
  const standalone=matchMedia('(display-mode: standalone)').matches ||
    (navigator                                     ).standalone===true;
  const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  const fullscreenApi=useMemo(()=>browserFullscreen(document),[]);
  const embedded=window.parent!==window;
  const mac=navigator.platform.startsWith('Mac') && !appleMobile;
  const [navigationNotice,setNavigationNotice]=useState('');
  const [moving,setMoving]=useState(false);
  const movingRef=useRef(false);
  const fadeLayer=useRef                     (null);
  const entranceButton=useRef                        (null);
  const worksButton=useRef                        (null);
  const worksPanel=useRef                  (null);
  const listOrigin=useRef                 (null);
  const viewer=useRef                     (null);
  const navigation=useRef                 (null);
  const exhibitionTitle='사라지는 것들';
  const isNamedExhibition=[exhibitionTitle,`《${exhibitionTitle}》`].includes(scene.title.trim());
  useEffect(()=>{
    if (kind!=='public') return;
    document.title=isNamedExhibition?exhibitionIntroduction.title:scene.title;
  },[kind,isNamedExhibition,scene.title]);
  const tourEnd=useMemo(()=>{
    if (!isNamedExhibition) return;
    const last=scene.placements.at(-1);
    const wall=last && scene.surfaces.find(surface=>surface.id===last.surfaceId);
    if (!last || !wall || length(wall)-last.offset<3.5) return;
    const point=onSurface(wall,last.offset+2.75,last.side*(wall.thickness/2+1.35));
    return collides(point,scene.surfaces)?undefined:point;
  },[scene,isNamedExhibition]);
  const vestibule=useMemo(()=>exhibitionVestibule(scene),[scene]);
  const firstPlacement=!vestibule && (isNamedExhibition || !showStudio) ? scene.placements[0] : undefined;
  const firstArtwork=scene.artworks.find(art=>art.id===firstPlacement?.artId);
  const openingAsset=firstArtwork?.assetId;
  const rooms=useMemo(()=>started?visitorRooms(scene):[],[scene,started]);
  useEffect(()=>{
    if (started || !openingAsset) return;
    const controller=new AbortController();
    const entry={controller,photo:warmPhoto(photoUrl(openingAsset,'texture'),controller.signal)};
    entryTask.current=entry;
    return ()=>{
      controller.abort();
      if (entryTask.current===entry) entryTask.current=null;
    };
  },[started,openingAsset]);
  useEffect(()=>{
    const update=()=>setFullscreen(fullscreenApi?.active()??false);
    const rejected=()=>{setFullscreen(false);setFullscreenNotice(true);};
    for (const event of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(event,update);
    for (const event of ['fullscreenerror','webkitfullscreenerror']) document.addEventListener(event,rejected);
    return ()=>{
      for (const event of ['fullscreenchange','webkitfullscreenchange']) document.removeEventListener(event,update);
      for (const event of ['fullscreenerror','webkitfullscreenerror']) document.removeEventListener(event,rejected);
    };
  },[fullscreenApi]);
  const leaveFullscreen=async()=>{
    try {
      if (fullscreenApi?.active()) await fullscreenApi.exit();
    } catch { /* Escape still closes browser fullscreen. */ }
  };
  const toggleFullscreen=async()=>{
    if (fullscreen) {leaveFullscreen();return;}
    setSidePanel(null);
    if (!fullscreenApi) {
      setFullscreenNotice(show=>!show);
      return;
    }
    try {
      await fullscreenApi.enter();
      setFullscreenNotice(false);
      setFullscreen(fullscreenApi.active());
    } catch {
      setFullscreenNotice(true);
    }
  };
  const start=(value        )=>{
    if(!value) {
      leaveFullscreen();
      setFullscreen(false);
      setFullscreenNotice(false);
      setNoWebGL(false);
      setSidePanel(null);
      setNavigationNotice('');
      setSelectedPlacement(null);
      listOrigin.current=null;
      openingImage.current=undefined;
      requestAnimationFrame(()=>entranceButton.current?.focus({preventScroll:true}));
    }
    setStarted(value);
  };
  const enter=async()=>{
    if (preparing) return;
    const task=entryTask.current;
    if (!openingAsset || !task) {
      start(true);
      return;
    }
    setPreparing(true);
    const image=await task.photo;
    if (task.controller.signal.aborted) return;
    openingImage.current=image?{assetId:openingAsset,image}:undefined;
    setPreparing(false);
    start(true);
  };
  if (!started) {
    const settings={className:'entrance-settings','aria-label':'설정 · Studio',title:'Studio 열기'};
    const gear=h('span',{'aria-hidden':true},'⚙');
    return h('main',{className:'viewer exhibition-entrance'},
      openingAsset && h('link',{rel:'preload',as:'image',href:photoUrl(openingAsset,'texture'),crossOrigin:'anonymous',fetchPriority:'high'}),
      showStudio && (kind==='preview'?h('button',{...settings,type:'button',onClick:onBack},gear):
        h('a',{...settings,href:'/studio'},gear)),
      h('div',{className:'entrance-content'},
        h('h1',null,isNamedExhibition?`《${exhibitionTitle}》`:scene.title),
        isNamedExhibition && h('p',{className:'entrance-subtitle',lang:'en'},exhibitionIntroduction.subtitle),
        h('button',{ref:entranceButton,type:'button',className:'primary enter',disabled:preparing,'aria-busy':preparing,onClick:enter},
          preparing?'전시장 준비 중…':'입장하기')
      )
    );
  }
  const togglePanel=(panel      )=>{
    setNavigationNotice('');
    setFullscreenNotice(false);
    setSidePanel(current=>current===panel?null:panel);
  };
  const navigate=async (move                               ,failure       )=>{
    if (movingRef.current) return;
    const camera=navigation.current;
    if (!camera) {
      setNavigationNotice(failure);
      return;
    }
    const arrive=()=>{
      if (navigation.current!==camera) return;
      if (move(camera)) {
        setSidePanel(null);
        worksButton.current?.focus({preventScroll:true});
      } else setNavigationNotice(failure);
    };
    const layer=fadeLayer.current;
    if (!layer?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      arrive();
      return;
    }
    movingRef.current=true;
    setMoving(true);
    let fade                    ;
    try {
      fade=layer.animate([{opacity:0},{opacity:1}],{duration:100,easing:'ease-in',fill:'forwards'});
      await fade.finished;
      if (!layer.isConnected || navigation.current!==camera) return;
      arrive();
      const reveal=layer.animate([{opacity:1},{opacity:0}],{duration:150,easing:'ease-out'});
      fade.cancel();
      fade=reveal;
      await reveal.finished;
    } finally {
      fade?.cancel();
      movingRef.current=false;
      setMoving(false);
    }
  };
  const artworkById=new Map(scene.artworks.map(art=>[art.id,art]));
  const roomPlacements=rooms.flatMap(room=>room.placements);
  const assigned=new Set(roomPlacements.map(placement=>placement.id));
  const ungrouped=scene.placements.filter(placement=>!assigned.has(placement.id));
  const workOrder=[...roomPlacements,...ungrouped].filter(placement=>artworkById.has(placement.artId));
  const detailIndex=detail?workOrder.findIndex(placement=>placement.id===detail.placementId):-1;
  const openWork=(art    ,placementId       ,mode               ='list')=>setDetail({art,placementId,mode});
  const closeWork=()=>{
    setDetail(null);
    if (!listOrigin.current) requestAnimationFrame(()=>viewer.current?.querySelector('canvas')?.focus({preventScroll:true}));
  };
  const stepWork=(step     )=>{
    const placement=detailIndex<0?undefined:workOrder[detailIndex+step];
    if (placement) openWork(artworkById.get(placement.artId) ,placement.id);
  };
  const workList=(placements            )=>placements.length ? h('ul',{className:'viewer-work-list'},...placements.map(placement=>{
    const art=artworkById.get(placement.artId);
    if (!art) return null;
    return h('li',{key:placement.id},
      h('button',{type:'button',className:'viewer-work-open','aria-haspopup':'dialog',
        'data-selected':selectedPlacement===placement.id?'true':undefined,
        onClick:(event           )=>{
          const panel=worksPanel.current;
          listOrigin.current=panel?{button:event.currentTarget                     ,panel,scrollTop:panel.scrollTop}:null;
          setSelectedPlacement(placement.id);
          openWork(art,placement.id);
        }},
        h('img',{src:photoUrl(art.assetId,'texture'),alt:'',width:54,height:46,loading:'lazy',decoding:'async'}),
        h('span',{className:'viewer-work-title'},art.title)),
      !noWebGL && h('button',{type:'button',className:'viewer-jump','aria-label':art.title+' 앞으로 이동',
        onClick:()=>navigate(camera=>camera.jumpToArtwork(art.id,placement.id),'이 작품 앞으로 이동할 수 없습니다.')},
        h(ViewerIcon,{name:'go'}),h('span',null,'앞으로 이동')));
  })) : null;
  const showInfo=kind==='demo'||!!scene.description;
  const fullscreenLabel=fullscreen?'전체화면 닫기':fullscreenApi?'전체화면':'전체화면 사용 방법';
  const controls=h('div',{className:'viewer-overlay',onKeyDown:(event              )=>{
    if (event.key!=='Escape') return;
    if (fullscreenNotice) {setFullscreenNotice(false);event.stopPropagation();return;}
    if (!sidePanel) return;
    const button=(event.currentTarget               ).querySelector                   ('[aria-expanded="true"]');
    event.stopPropagation();
    togglePanel(sidePanel);
    button?.focus({preventScroll:true});
  }},
    h('div',{className:'viewer-sidebar'},
      h('div',{className:'viewer-tabs'},
        h('button',{ref:worksButton,type:'button',className:'viewer-icon','aria-label':'작품 목록',title:'작품 목록',
          'aria-expanded':sidePanel==='works','aria-controls':'viewer-works',
          onClick:()=>togglePanel('works')},h(ViewerIcon,{name:'menu'})),
        vestibule && exhibitionWallCopy(scene) && h('button',{type:'button','aria-haspopup':'dialog',onClick:()=>{
        setSidePanel(null);
        setIntroduction('exhibition');
      }},'전시 서문'),
      showInfo && h('button',{type:'button','aria-expanded':sidePanel==='info','aria-controls':'viewer-info',
          onClick:()=>togglePanel('info')},'전시 정보')
      ),
      showInfo && h('aside',{id:'viewer-info',className:'viewer-panel',hidden:sidePanel!=='info'},
        h('div',{className:'exhibition-copy'},h('h2',null,scene.title),
          scene.description && h('p',{className:'exhibition-description'},scene.description))),
      h('aside',{ref:worksPanel,id:'viewer-works',className:'viewer-panel',hidden:sidePanel!=='works','aria-labelledby':'viewer-works-title'},
        h('div',{className:'viewer-works-header'},
          h('div',{className:'viewer-works-heading'},
            h('h2',{id:'viewer-works-title'},'작품 목록'),
            !noWebGL && h('button',{type:'button',className:'quiet',onClick:()=>{
              if (!navigation.current) return;
              navigation.current.reset();
              setSidePanel(null);
              worksButton.current?.focus({preventScroll:true});
            }},'처음 위치')),
          navigationNotice && h('p',{className:'viewer-navigation-notice',role:'status'},navigationNotice)),
        ...rooms.map((room,index)=>{
          const door=room.entrance;
          const label=(index+1)+'관';
          if (!room.placements.length && (!door || noWebGL)) return null;
          return h('section',{key:label},
            h('div',{className:'viewer-room'},
              h('h3',null,label),
              door && !noWebGL && h('button',{type:'button',className:'viewer-jump','aria-label':label+' 첫 출입문으로 바로 이동',
                onClick:()=>navigate(camera=>camera.jumpToDoor(door),label+' 출입문 앞으로 이동할 수 없습니다.')},
                h(ViewerIcon,{name:'go'}),h('span',null,'입구로 이동'))
            ),
            workList(room.placements));
        }),
        workList(ungrouped),
        !scene.placements.length && h('p',{className:'muted'},'배치된 작품이 없습니다.')
      )
    ),
    h('div',{className:'viewer-top-actions'},
      h('div',{className:'viewer-icon-buttons'},
        !!scene.soundtrack?.length&&h(SoundtrackControls,{tracks:scene.soundtrack,origin:audioOrigin,
          open:sidePanel==='audio',toggle:()=>togglePanel('audio')}),
        h('button',{type:'button',className:'viewer-icon','aria-label':'조작 안내','aria-expanded':sidePanel==='help','aria-controls':'viewer-help',
          title:'조작 안내',onClick:()=>togglePanel('help')},h(ViewerIcon,{name:'help'})),
        !standalone && h('button',{type:'button',className:'viewer-icon viewer-fullscreen','aria-label':fullscreenLabel,title:fullscreenLabel,
          'aria-controls':'viewer-fullscreen-options',
          ...(fullscreenApi?{'aria-pressed':fullscreen}:{'aria-expanded':fullscreenNotice}),
          onClick:toggleFullscreen},h(ViewerIcon,{name:fullscreen?'contract':'expand'})),
        h('button',{type:'button',className:'viewer-icon','aria-label':'관람 나가기',title:'관람 나가기',
          onClick:()=>start(false)},h(ViewerIcon,{name:'exit'}))
      ),
      h('aside',{id:'viewer-help',className:'viewer-panel viewer-help',hidden:sidePanel!=='help', 'aria-labelledby':'viewer-help-title'},
        h('h2',{id:'viewer-help-title'},'조작 안내'),
        h('ul',null,
          h('li',null,'왼쪽 조이스틱을 조금 밀면 걷고, 끝까지 밀면 달립니다. PC에서는 ',h('kbd',null,'WASD'),' 키로 이동합니다.'),
          h('li',null,'화면을 좌우로 드래그해 둘러보세요.'),
          h('li',null,'작품 가까이에서 오른쪽 아래의 ‘크게 보기’를 누르면 사진이 열립니다. 벽면 캡션을 누르면 작품 설명을 읽을 수 있습니다.'),
          h('li',null,'오른쪽 아래 눈 아이콘을 눌러 1인칭과 3인칭을 전환하세요.')
        ),
        h('div',{className:'viewer-help-credits'},
          isNamedExhibition && h('p',null,'전시 제작 · 이원희 @imnotwonhee'),
          h('p',null,'아바타 저작권 · ',
            h('a',{href:new URL('./avatars/credits.txt',import.meta.url).href,target:'_blank',rel:'noopener'},'João Baltieri · CC BY 4.0')))
      ),
      !standalone && h('aside',{id:'viewer-fullscreen-options',className:'viewer-panel viewer-fullscreen-notice',
        hidden:!fullscreenNotice,'aria-labelledby':'viewer-fullscreen-title'},
        h('h2',{id:'viewer-fullscreen-title'},appleMobile?'주소창 없이 관람하기':'전체화면 사용 방법'),
        appleMobile ? h('div',{className:'fullscreen-options-copy'},
          h('p',null,'Safari 페이지 메뉴에서 ',h('strong',null,'도구 막대 가리기'),'를 선택하세요.'),
          h('p',null,'홈 화면에 추가해 웹 앱으로 열면 주소창 없이 관람할 수 있습니다.')
        ) : mac ? h('p',null,'Mac의 브라우저 창에서 ',h('kbd',null,'⌃⌘F'),'를 누르면 창이 전체화면으로 전환됩니다.')
          : h('p',null,'브라우저 메뉴에서 전체화면을 선택하세요.'),
        embedded && h('a',{className:'secondary',href:location.href,target:'_blank',rel:'noopener'},'전시를 새 탭에서 열기'),
        h('button',{type:'button',className:'secondary',onClick:()=>{
          setFullscreenNotice(false);
          viewer.current?.querySelector                   ('.viewer-fullscreen')?.focus({preventScroll:true});
        }},'닫기'))
    )
  );
  return h('div',{ref:viewer,className:'viewer is-walking'},
    h('main',{'aria-label':scene.title+' 3D 관람'},
      h(Viewport,{scene,started,setStarted:start,artOpen:!!detail||!!sidePanel||fullscreenNotice||moving||!!introduction,
        openingPlacement:firstPlacement?.id,openingImage:openingImage.current,tourEnd,vestibule,
        onIntroduction:setIntroduction,
        onArt:(art    ,placementId       )=>{
          listOrigin.current=null;
          openWork(art,placementId,'caption');
        },onPhoto:(art    ,placementId       )=>{
          listOrigin.current=null;
          openWork(art,placementId,'photo');
        },onFailure:setNoWebGL,navigation,overlay:controls})
    ),
    h('div',{ref:fadeLayer,className:`viewer-jump-fade${moving?' is-active':''}`,'aria-hidden':true}),
    introduction && h(IntroductionDialog,{scene,introduction,onClose:()=>setIntroduction(null)}),
    detail?.mode==='caption' && h(CaptionDialog,{art:detail.art,onClose:closeWork}),
    detail && detail.mode!=='caption' && h(WorkDialog,{art:detail.art,index:detailIndex,total:workOrder.length,
      onStep:stepWork,onClose:closeWork,listOrigin:listOrigin.current,photoOnly:detail.mode==='photo'})
  );
}
