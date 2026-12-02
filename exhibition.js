import {createRoot} from 'react-dom/client';
import {validate} from './scene.js';
import {h, Viewer} from './ui.js';

const root=createRoot(document.getElementById('root') );
try {
  const module=new URL(import.meta.url);
  const snapshot=new URL('./exhibition.json',module);
  snapshot.search=module.search;
  const response=await fetch(snapshot);
  if (!response.ok) throw new Error('Exhibition could not be loaded.');
  const {scene}=await response.json();
  const error=validate(scene,true);
  if (error) throw new Error(error);
  root.render(h(Viewer,{scene,kind:'public',showStudio:false}));
} catch {
  root.render(h('main',{className:'no-exhibition',role:'alert'},
    h('h1',null,'전시를 불러오지 못했습니다.'),
    h('button',{className:'primary',type:'button',onClick:()=>location.reload()},'다시 시도')));
}
