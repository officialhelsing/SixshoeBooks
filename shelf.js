(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const books=JSON.parse($('#catalogue').textContent);
  const articles=Array.from(document.querySelectorAll('.shelf article'));
  const dialog=$('.reader'),info=$('.details'),art=$('#art'),spread=$('.spread'), night=$('.night');
  const root=document.documentElement;
  const storageKey='sixshoe.reading.v1';
  let shelf={};
  try {shelf=JSON.parse(localStorage.getItem(storageKey))||{};} catch {}
  const state=book=>shelf[book.id]??={};
  const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify(shelf));}catch{}};
  const path=book=>'books/'+book.id+'/';
  const cached=new Map();
  let selected='all',current=null,leaves=[],page=1,serial=0,previousPick,visible=true;
  const sky=$('#sky');
  function reflectSky(){
    sky.setAttribute('aria-label',root.dataset.sky==='day'?'Switch to night':'Switch to daylight');
  }
  sky.onclick=()=>{
    root.dataset.sky=root.dataset.sky==='day'?'night':'day';
    try{localStorage.setItem('sixshoe.sky',root.dataset.sky);}catch{}
    reflectSky();
  };
  reflectSky();
  const sync=()=>night.classList.toggle('rest',document.hidden||!visible||dialog.open);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(night);
  document.addEventListener('visibilitychange',sync);

  function reflectBook(book) {
    const card=document.getElementById(book.id);
    const {saved,position}=state(book);
    const label=(saved?'Remove bookmark from ':'Save ')+book.title;
    const buttons=[card.querySelector('.save')];
    if (book===current)buttons.push($('#keep'));
    buttons.forEach(button=>{
      button.setAttribute('aria-pressed',Boolean(saved));
      button.setAttribute('aria-label',label);
      button.title=label;
    });
    card.querySelector('.age span').textContent=position===book.count?'Read again':position>1?'Page '+position:'';
  }

  // Both views use the shelf's existing choices and saved-book state.
  const series=$('.series');
  const mobileSeries=document.createElement('label');
  mobileSeries.className='mobile-series';
  const currentSeries=document.createElement('span');
  currentSeries.setAttribute('aria-hidden','true');
  const selector=document.createElement('select');
  selector.setAttribute('aria-label','Filter books');
  for(const button of series.querySelectorAll('button')){
    selector.add(new Option(button.textContent,button.dataset.filter));
  }
  selector.add(new Option('Saved','saved'));
  selector.value=selected;
  currentSeries.textContent=selector.selectedOptions[0].text;
  selector.onchange=()=>filter(selector.value);
  mobileSeries.append(currentSeries,selector);
  series.before(mobileSeries);
  const phone=matchMedia('(max-width:43rem)');
  phone.addEventListener('change',()=>filter(selected));
  addEventListener('pageshow',()=>filter(selected));
  function filter(key){
    selected=key;
    let total=0;
    for(const card of articles){
      card.hidden=key==='saved'?!shelf[card.id]?.saved:key!=='all'&&card.dataset.series!==key;
      if (!card.hidden)total++;
    }
    selector.value=key;
    currentSeries.textContent=selector.selectedOptions[0].text;
    $('#heading').textContent=key==='saved'&&!phone.matches?'Saved books':'The bookshelf';
    $('#saved').setAttribute('aria-pressed',key==='saved');
    $('.empty').hidden=total!==0;
    for (const button of document.querySelectorAll('.series button'))button.setAttribute('aria-pressed',button.dataset.filter===key);
    $('#shelf-status').textContent=total+(total===1?' story':' stories');
  }
  function bookmark(book){
    state(book).saved=!state(book).saved;
    persist();reflectBook(book);filter(selected);
  }
  for (const button of document.querySelectorAll('[data-filter]')) button.onclick=()=>filter(button.dataset.filter);
  $('#saved').onclick=()=>{filter('saved');$('#shelf').scrollIntoView();};
  $('.all-link').onclick=()=>filter('all');
  $('#keep').onclick=()=>bookmark(current);
  for (const book of books){
    const card=document.getElementById(book.id);
    reflectBook(book);
    card.querySelector('.save').onclick=()=>bookmark(book);
    card.querySelector('.read').onclick=e=>{
      if (e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      e.preventDefault();openBook(book);
    };
  }
  $('#choose').onclick=()=>{
    const options=books.filter(b=>b!==previousPick);
    previousPick=options[Math.floor(Math.random()*options.length)];
    openBook(previousPick);
  };
  const clamp=(book,n)=>Math.max(1,Math.min(book.count,Math.round(Number(n)||1)));
  const address=(book,n)=>'#read/'+book.id+'/'+n;
  function openBook(book){
    const n=state(book).position===book.count ? 1 : clamp(book,state(book).position);
    history.pushState({fromShelf:true},'',address(book,n));
    read(book,n);
  }
  async function read(book,n){
    const token=++serial;
    current=book;leaves=[];
    reflectBook(book);
    $('#story-title').textContent=book.title;
    $('#info-title').textContent=book.title;
    $('#label').textContent=book.series;
    $('#summary').textContent=book.description;
    $('#facts').textContent=book.age+' · '+book.words.toLocaleString('en-GB')+' words · '+book.count+' scenes';
    $('#pdf').href=path(book)+book.pdf;
    $('#epub').href=path(book)+book.epub;
    $('#jacket').href=$('.jacket').src=path(book)+'Cover.jpg';
    $('#jacket').download=book.title+' – Cover.jpg';
    $('#progress').max=book.count;
    const busy=active=>{
      spread.setAttribute('aria-busy',active);
      $('#prev').disabled=$('#next').disabled=$('#progress').disabled=active;
    };
    busy(true);
    art.removeAttribute('src');art.alt='';
    $('#words').textContent='';$('#count').textContent='';
    if (!dialog.open)dialog.showModal();
    sync();
    try{
      if(!cached.has(book.id)){
        const response=await fetch(path(book)+'story.json');
        if(!response.ok)throw Error('Edition missing');
        cached.set(book.id,await response.json());
      }
      if(token!==serial)return;
      leaves=cached.get(book.id);
      busy(false);
      turn(n);
    }catch {
      if(token!==serial)return;
      $('#words').innerHTML='<p>This page couldn’t load.</p><p><a href="'+$('#pdf').href+'">Open the reading PDF</a></p>';
    }
  }
  let scene=0;
  function turn(n){
    if(!leaves.length)return;
    page=clamp(current,n);
    const leaf=leaves[page-1],id=++scene;
    state(current).position=page;
    persist();reflectBook(current);
    const next=address(current,page);
    if(location.hash!==next)history.replaceState(history.state,'',next);
    $('#prev').disabled=page===1;
    $('#progress').value=page;
    $('#progress').style.setProperty('--through',100*(page-1)/(leaves.length-1)+'%');
    $('#progress').setAttribute('aria-valuetext',page+' of '+leaves.length);
    $('#count').textContent=page+' of '+leaves.length;
    const last=page===leaves.length;
    $('#next').classList.toggle('done',last);
    $('#next').setAttribute('aria-label',last?'Finish and return to the bookshelf':'Next page');
    const picture=new Image();
    picture.src=path(current)+leaf.art;
    const show=()=>{
      if(id!==scene||!dialog.open)return;
      art.alt=leaf.alt;
      art.src=picture.src;
      $('#words').innerHTML=leaf.prose;
      $('#words').classList.toggle('long',leaf.prose.length>218);
      spread.scrollTop=0;
      $('.text').scrollTop=0;
      spread.setAttribute('aria-label','Page '+page+' of '+leaves.length);
      if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
        spread.animate([{opacity:.68},{opacity:1}],{duration:180,easing:'ease-out'});
      }
      if(!last){const warm=new Image();warm.src=path(current)+leaves[page].art;}
    };
    picture.decode().then(show,show);
  }
  function dismiss(){
    ++serial;++scene;
    if(info.open)info.close();
    if(dialog.open)dialog.close();
    current=null;leaves=[];sync();
  }
  function leave(){
    dismiss();
    if(history.state?.fromShelf) history.back();
    else history.replaceState(null,'',location.pathname+location.search);
  }
  const forward=()=>page===leaves.length?leave():turn(page+1);
  $('#leave').onclick=leave;
  $('#next').onclick=forward;
  $('#prev').onclick=()=>turn(page-1);
  $('#progress').oninput=e=>turn(e.target.value);
  $('#more').onclick=()=>info.showModal();
  $('#close-info').onclick=()=>info.close();
  dialog.addEventListener('cancel',e=>{e.preventDefault();leave();});
  info.onclick=e=>{
    if(e.target!==info)return;
    const r=info.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)info.close();
  };
  dialog.addEventListener('keydown',e=>{
    if(e.target===$('#progress')||e.metaKey||e.ctrlKey||e.altKey||info.open||!leaves.length)return;
    const offset={ArrowLeft:-1,ArrowRight:1}[e.key];
    if(offset){e.preventDefault();turn(page+offset);}
  });
  let start;
  spread.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null;},{passive:true});
  spread.addEventListener('touchcancel',()=>{start=null;},{passive:true});
  spread.addEventListener('touchend',e=>{
    if(!start||e.touches.length)return;
    const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.75)turn(page+(dx<0?1:-1));
    start=null;
  },{passive:true});
  function restore(){
    const [,id,n]=location.hash.split('/');
    const book=location.hash.startsWith('#read/')&&books.find(b=>b.id===id);
    if(book)read(book,clamp(book,n));else if(dialog.open)dismiss();
  }
  window.addEventListener('popstate',restore);
  restore();
})();
