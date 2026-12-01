                                
                                   
                                        
                                 
  
                                                                     

export function browserFullscreen(document         ) {
  const page=document.documentElement                 ;
  const webkit=document                  ;
  if (document.fullscreenEnabled!==false &&
    typeof page.requestFullscreen==='function' && typeof document.exitFullscreen==='function') {
    return {
      active:()=>document.fullscreenElement===page,
      enter:()=>page.requestFullscreen(),
      exit:()=>document.exitFullscreen()
    };
  }
  if (webkit.webkitFullscreenEnabled!==false &&
    typeof page.webkitRequestFullscreen==='function' && typeof webkit.webkitExitFullscreen==='function') {
    return {
      active:()=>webkit.webkitFullscreenElement===page,
      enter:()=>page.webkitRequestFullscreen (),
      exit:()=>webkit.webkitExitFullscreen ()
    };
  }
  return null;
}
