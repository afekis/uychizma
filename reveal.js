/* UyChizma: ko'rinishga kirganda paydo bo'lish (butun sayt).
   Matnlar so'zma-so'z oqib chiqadi, bloklar pastdan suzib chiqadi.
   Animatsiya tugagach so'zlar asl matnga qaytariladi, shunda ruscha tarjima buzilmaydi. */
(function(){ try{
  if(!('IntersectionObserver' in window)) return;
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var root=document.documentElement; root.classList.add('rv');
  var css=document.createElement('style'); css.id='rvCss'; css.textContent=
   'html.rv .rv-w{display:inline-block;opacity:0;transform:translateY(.55em);filter:blur(5px);transition:opacity .5s ease,transform .65s cubic-bezier(.2,.75,.2,1),filter .5s ease}'+
   'html.rv .rv-on .rv-w{opacity:1;transform:none;filter:none}'+
   'html.rv .rv-b{opacity:0;transform:translateY(26px);transition:opacity .65s ease,transform .85s cubic-bezier(.2,.75,.2,1)}'+
   'html.rv .rv-b.rv-in{opacity:1;transform:none}'+
   'html.rv .sc-card.rv-b,html.rv img.rv-b{clip-path:inset(0 0 100% 0);opacity:1;transform:none;transition:clip-path 1s cubic-bezier(.65,0,.35,1)}'+
   'html.rv .sc-card.rv-b img{transform:scale(1.14);transition:transform 1.4s cubic-bezier(.2,.75,.2,1)}'+
   'html.rv .sc-card.rv-b.rv-in,html.rv img.rv-b.rv-in{clip-path:inset(0)}html.rv .sc-card.rv-b.rv-in img{transform:none}'+
   '@keyframes rvDrop{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}html.rv .rv-h{animation:rvDrop .6s cubic-bezier(.2,.75,.2,1) both}';
  (document.head||root).appendChild(css);

  var WORDS='h1,h2,h3,h4,p,figcaption,.flabel,.eyebrow,.note,.hint,.sub,.lbl,.muted,li';
  var BLOCKS='.card,.u,.i,.it,.plink,.panel,.field,.btn,.seg,.checks,.qcnt,.row2,.bjblk,.step3,.sc-card,.appdl,.shtamp,.homego,.stylecard,.maket,.cplan,.tablebox,.svgbox,.chips,.plan,.price,.tips,.steps,.items,figure,table,img';
  var NO='.qpages,.qnav,#qPick,header,nav,.snav,.top,#splash,.promo,.modal,.coach,.toast,.toast-host,[role=dialog],dialog,.sheet,.fab,.pop,#fbBox,.fb,svg,select,option,canvas,[contenteditable],[aria-live]';
  var STEP=50, MAXD=1300;
  function bad(el){ if(el.closest(NO)) return true; /* 3D oyna va uni o'z ichiga olgan bloklar xira bo'lib chiqmasin: darhol tiniq ko'rinadi */ if(el.matches&&el.matches('.viewer')) return true; if(el.querySelector&&el.querySelector('.viewer,canvas,#resViewer')) return true; var cs=getComputedStyle(el); if(cs.position==='fixed'||cs.position==='sticky') return true; for(var p=el.parentElement;p&&p!==document.body;p=p.parentElement){ var ps=getComputedStyle(p).position; if(ps==='fixed'||ps==='sticky') return true; } return false; }
  function split(el){ var pairs=[], i=0, tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null), list=[], n;
    while((n=tw.nextNode())){ if(n.nodeValue.trim() && !(n.parentNode.closest&&n.parentNode.closest('button,select,textarea,svg'))) list.push(n); }
    list.forEach(function(t){ var wrap=document.createElement('span'); t.nodeValue.split(/(\s+)/).forEach(function(part){ if(!part) return; if(/^\s+$/.test(part)){ wrap.appendChild(document.createTextNode(part)); return; } var w=document.createElement('span'); w.className='rv-w'; w.style.transitionDelay=Math.min(i++*STEP,MAXD)+'ms'; w.textContent=part; wrap.appendChild(w); }); t.parentNode.replaceChild(wrap,t); pairs.push([wrap,t]); });
    return {pairs:pairs,count:i}; }
  function words(el){ var r=split(el); if(!r.count) return; el.getBoundingClientRect();
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ el.classList.add('rv-on'); }); });
    setTimeout(function(){ r.pairs.forEach(function(x){ if(x[0].parentNode) x[0].parentNode.replaceChild(x[1],x[0]); }); el.classList.remove('rv-on'); }, Math.min(r.count*STEP,MAXD)+900); }
  var io=new IntersectionObserver(function(es){ var k=0; es.forEach(function(e){ if(!e.isIntersecting) return; var el=e.target; io.unobserve(el); if(el.closest('.qpages,.qnav,#qPick')){ el.classList.remove('rv-b'); return; }
      if(el.classList.contains('rv-b')){ el.style.transitionDelay=Math.min(k++*90,540)+'ms'; el.classList.add('rv-in'); setTimeout(function(){ el.style.transitionDelay=''; },1700); }
      else words(el); }); },{rootMargin:'0px 0px -6% 0px'});
  function arm(scope){ scope=scope||document;
    scope.querySelectorAll(BLOCKS).forEach(function(el){ if(el.__rv) return; el.__rv=1; if(el.parentElement&&el.parentElement.closest('.rv-b')&&!el.matches('.u,.i,.it,.plink,.sc-card,.step3,.stylecard,.maket')) return; if(el.tagName==='IMG'&&el.closest('.sc-card,.card,.bjblk,.appdl,figure')) return; if(bad(el)) return; el.classList.add('rv-b'); io.observe(el); });
    scope.querySelectorAll(WORDS).forEach(function(el){ if(el.__rv) return; el.__rv=1; if(bad(el)||el.closest('button,a.btn,label')) return; if(el.querySelector('input,select,textarea,button,canvas,svg,img')) return; var t=el.textContent.trim(); if(!t||t.split(/\s+/).length>60) return; if(el.parentElement&&el.parentElement.closest(WORDS)) return; io.observe(el); }); }
  window.ucReveal=arm;
  /* index.html: ekran (bo'lim) ochilganda uning yangi elementlari ham animatsiya bilan chiqadi */
  function watchScreens(){ var mo=new MutationObserver(function(ms){ ms.forEach(function(m){ var s=m.target; if(s.hasAttribute&&!s.hidden&&s.matches&&s.matches('[data-screen]')) setTimeout(function(){ arm(s); },30); }); });
    document.querySelectorAll('[data-screen]').forEach(function(s){ mo.observe(s,{attributes:true,attributeFilter:['hidden','class','style']}); }); }
  /* boshqa sahifalar (ustalar, biznes...): keyin yuklangan ro'yxatlar ham animatsiya bilan chiqadi */
  function watchBody(){ var t=0; new MutationObserver(function(){ clearTimeout(t); t=setTimeout(function(){ arm(document); },60); }).observe(document.body,{childList:true,subtree:true}); }
  /* sarlavha qatori (logo, menyu, tugmalar) sahifa ochilganda yuqoridan birma-bir tushadi */
  function header(){ var i=0; document.querySelectorAll('header a, header button').forEach(function(el){ if(el.parentElement.closest('header a, header button')) return; var r=el.getBoundingClientRect(); if(!r.width) return; el.style.animationDelay=(i++*70)+'ms'; el.classList.add('rv-h'); setTimeout(function(){ el.classList.remove('rv-h'); el.style.animationDelay=''; },1600+i*70); }); }
  function start(){ header(); arm(document); if(document.querySelector('[data-screen]')) watchScreens(); else watchBody(); }
  function ready(){ var sp=document.getElementById('splash'); if(!sp||!sp.isConnected){ start(); return; } var t0=Date.now(); (function w(){ if(!sp.isConnected||Date.now()-t0>4600) start(); else setTimeout(w,120); })(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',ready); else ready();
 }catch(e){ try{ document.documentElement.classList.remove('rv'); }catch(_){} } })();
