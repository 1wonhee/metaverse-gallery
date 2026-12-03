import {createRoot} from 'react-dom/client';
import {validate} from './scene.js';
import {h, Viewer} from './ui.js';
import {setPublishedPhotoOrigin} from './three-gallery.js';

const root=createRoot(document.getElementById('root') );
const studio=new URL('https://kmu5team.wowhee.chatgpt.site');
async function readPublished(url    , options             ) {
  const response=await fetch(url,options);
  if (!response.ok) throw new Error('Exhibition could not be loaded.');
  const {scene}=await response.json();
  const error=validate(scene,true);
  if (error) throw new Error(error);
  return scene;
}
try {
  const module=new URL(import.meta.url);
  const snapshot=new URL('./exhibition.json',module);
  snapshot.search=module.search;
  const scene=await readPublished(new URL('/api/public',studio),{
    credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6500)
  }).then(published=>{
    setPublishedPhotoOrigin(studio);
    return published;
  },()=>readPublished(snapshot));
  root.render(h(Viewer,{scene,kind:'public',showStudio:false,audioOrigin:studio}));
} catch {
  root.render(h('main',{className:'no-exhibition',role:'alert'},
    h('h1',null,'전시를 불러오지 못했습니다.'),
    h('button',{className:'primary',type:'button',onClick:()=>location.reload()},'다시 시도')));
}
