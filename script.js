/* ============================================================
   MINERALOGIJA — scrollytelling script
   ============================================================ */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
gsap.registerPlugin(ScrollTrigger);

/* ============ Lenis + GSAP integration (single ticker) ============ */
let lenis;
if (!REDUCED){
  lenis = new Lenis({
    duration: 0.95,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 1,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => { lenis.raf(time * 1000); });
  gsap.ticker.lagSmoothing(0);
}
ScrollTrigger.defaults({ anticipatePin: 1 });

/* ============ Deferred init: wait until layout is FINAL before creating pins.
   This is the cure for pin overlap — when ScrollTrigger computes pin positions
   against a still-shifting layout, spacers desynchronize and adjacent pins
   collide. We wait for: window.load + document.fonts.ready + all <img> loaded. */
function whenAllImagesLoaded(){
  const imgs = Array.from(document.images);
  return Promise.all(imgs.map(img =>
    img.complete
      ? Promise.resolve()
      : new Promise(res => { img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true }); })
  ));
}
function whenWindowLoaded(){
  return document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise(res => window.addEventListener('load', res, { once: true }));
}
function whenFontsReady(){
  return (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
}
const __pinQueue = [];
function deferPin(fn){ __pinQueue.push(fn); }
Promise.all([whenWindowLoaded(), whenFontsReady(), whenAllImagesLoaded()]).then(() => {
  // First refresh so ScrollTrigger sees the final layout
  ScrollTrigger.refresh();
  // Now create every deferred pin
  __pinQueue.forEach(fn => { try { fn(); } catch(e){ console.error(e); } });
  // One more refresh after pin creation to settle spacers
  requestAnimationFrame(() => ScrollTrigger.refresh());
});

/* ============ progress bar + side nav active ============ */
const progressBar = document.getElementById('progress-bar');
const navLinks = document.querySelectorAll('#sidenav a');
const sections = document.querySelectorAll('.section');

ScrollTrigger.create({
  trigger: 'body',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => { progressBar.style.width = (self.progress*100) + '%'; }
});

// Side-nav active section detection via IntersectionObserver —
// completely decoupled from pinned ScrollTriggers so they can't interfere.
const navObserver = new IntersectionObserver((entries) => {
  // Find the entry whose center is closest to viewport center
  let best = null, bestDist = Infinity;
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const r = e.target.getBoundingClientRect();
    const center = r.top + r.height / 2;
    const dist = Math.abs(center - window.innerHeight / 2);
    if (dist < bestDist){ bestDist = dist; best = e.target; }
  });
  if (best){
    const id = best.id;
    navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#'+id));
  }
}, { threshold: [0, 0.25, 0.5, 0.75, 1], rootMargin: '-30% 0px -30% 0px' });
sections.forEach(sec => navObserver.observe(sec));

/* smooth-scroll anchor clicks */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', (e)=>{
    const id = a.getAttribute('href').slice(1);
    const t = document.getElementById(id);
    if (!t) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(t, { duration: 1.4 });
    else t.scrollIntoView({behavior:'smooth'});
  });
});

/* ============ HERO — particle crystallization + title reveal ============ */
(function heroCanvas(){
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  let w, h, particles = [];
  const N = REDUCED ? 70 : 220;

  function resize(){
    w = canvas.width = window.innerWidth * DPR;
    h = canvas.height = window.innerHeight * DPR;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
  }
  resize();
  window.addEventListener('resize', ()=>{
    resize();
    // re-seed particles to fill new size
    particles.forEach(p => { if (p.x > w) p.x = Math.random()*w; if (p.y > h) p.y = Math.random()*h; });
  });

  // particles slowly drift
  for (let i = 0; i < N; i++){
    particles.push({
      x: Math.random()*w,
      y: Math.random()*h,
      vx: (Math.random()-0.5)*0.4 * DPR,
      vy: (Math.random()-0.5)*0.4 * DPR,
      r: (Math.random()*2.2+1.2) * DPR,
      hue: Math.random() > 0.5 ? 195 : (Math.random() > 0.5 ? 270 : 150),
    });
  }
  function loop(){
    ctx.clearRect(0,0,w,h);
    for (let i = 0; i < N; i++){
      const p = particles[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      for (let j = i+1; j < N; j++){
        const q = particles[j];
        const dx = p.x-q.x, dy = p.y-q.y;
        const d = Math.sqrt(dx*dx+dy*dy);
        const linkDist = 170*DPR;
        if (d < linkDist){
          const alpha = 0.35 * (1 - d/linkDist);
          ctx.strokeStyle = `hsla(${p.hue},90%,75%,${alpha})`;
          ctx.lineWidth = 0.6 * DPR;
          ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(q.x,q.y); ctx.stroke();
        }
      }
      // bright glowing dot
      ctx.fillStyle = `hsla(${p.hue},95%,80%,0.95)`;
      ctx.shadowBlur = 18; ctx.shadowColor = `hsla(${p.hue},95%,75%,0.9)`;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    requestAnimationFrame(loop);
  }
  loop();
})();

/* hero title char reveal */
gsap.timeline({delay: 0.3})
  .to('.hero-title .char', {
    opacity: 1, y: 0, scale: 1, rotate: 0, filter: 'blur(0px)',
    duration: 1.2, stagger: { each: 0.045, from: 'random' }, ease: 'power3.out'
  })
  .to('.hero-eyebrow', { opacity: 1, duration: 1 }, 0.4)
  .to('.hero-sub', { opacity: 1, y: 0, duration: 1 }, 1.0)
  .to('.hero-cta', { opacity: 1, duration: 1 }, 1.2)
  .to('.hero-scroll-cue', { opacity: 1, duration: 0.8 }, 1.6);

/* hero parallax on scroll */
gsap.to('.hero-title', {
  scale: 1.4, opacity: 0, filter: 'blur(8px)', y: -100,
  scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true }
});
gsap.to('.hero-sub', { opacity: 0, y: -60, scrollTrigger: { trigger:'#hero', start:'top top', end:'bottom top', scrub: true }});

/* ============ HISTORY — horizontal pinned scroll ============ */
(function historyTrack(){
  const rail = document.querySelector('.history-rail');
  const track = document.querySelector('.history-track');
  if (!rail || !track) return;
  const cards = document.querySelectorAll('.hcard');

  // Make cards visible by default — entrance animation handled below
  gsap.set(cards, { opacity: 0.25, y: 20 });

  deferPin(() => {
    // Function-based so they re-evaluate on every ScrollTrigger.refresh()
    const calcScroll = () => rail.scrollWidth - track.clientWidth + 80;

    const hTween = gsap.to(rail, {
      x: () => -calcScroll(),
      ease: 'none',
      scrollTrigger: {
        trigger: '.history-section',
        start: 'top top',
        end: () => '+=' + calcScroll(),
        pin: true,
        pinSpacing: true,
        scrub: true,
        invalidateOnRefresh: true,
      }
    });

    cards.forEach((c)=>{
      gsap.fromTo(c,
        { opacity: 0.3, y: 30, scale: 0.96 },
        {
          opacity: 1, y: 0, scale: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: c,
            containerAnimation: hTween,
            start: 'left 92%',
            end: 'left 55%',
            scrub: true,
          }
        }
      );
    });
  });
})();

/* ============ BRAGG LAB — pinned multi-stage animation ============ */
(function braggLab(){
  const sec = document.querySelector('.bragg-section');
  if (!sec) return;
  const atoms = sec.querySelectorAll('.lattice circle');
  const dMark = sec.querySelectorAll('.d-mark line, .d-mark text');
  const beamsIn = sec.querySelectorAll('.beam-in line');
  const beamsOut = sec.querySelectorAll('.beam-out line');
  const thetaG = sec.querySelectorAll('.theta path, .theta text');
  const formulaChars = sec.querySelectorAll('.bragg-formula .char, .bragg-formula .eq');

  gsap.set(formulaChars, { opacity: 0, y: 20 });

  deferPin(() => {
   const tl = gsap.timeline({
    scrollTrigger: {
      trigger: sec,
      start: 'top top',
      end: '+=1800',
      pin: true,
      pinSpacing: true,
      scrub: true,
      invalidateOnRefresh: true,
    }
   });

   tl.to(atoms, { opacity: 1, duration: 0.6, stagger: { each: 0.02, from: 'random' } })
    .to(dMark, { opacity: 1, duration: 0.4 }, '<0.2')
    .to(beamsIn, { opacity: 1, duration: 0.5, stagger: 0.1 }, '+=0.1')
    .to(thetaG, { opacity: 1, duration: 0.4 }, '<')
    .to(beamsOut, { opacity: 1, duration: 0.5, stagger: 0.1 }, '+=0.1')
    .to(formulaChars, { opacity: 1, y: 0, duration: 0.5, stagger: 0.07 }, '+=0.1');
  });
})();

/* ============ MINERAL CORE — conditions reveal ============ */
(function mineralCore(){
  const sec = document.querySelector('.mineral-section');
  if (!sec) return;
  const conds = sec.querySelectorAll('.cond');
  const orb = sec.querySelector('.core-orb');
  const ring = sec.querySelector('.core-ring');
  const exceptions = sec.querySelectorAll('.exception');
  const split = sec.querySelector('.vs-split');

  gsap.set(conds, { opacity: 0, scale: .8 });
  gsap.set(orb, { opacity: 0, scale: .5 });
  gsap.set(ring, { opacity: 0, rotate: -30 });

  ScrollTrigger.create({
    trigger: '.mineral-core',
    start: 'top 70%',
    once: true,
    onEnter: ()=>{
      gsap.to(orb, { opacity: 1, scale: 1, duration: 1.6, ease: 'power3.out' });
      gsap.to(ring, { opacity: 1, rotate: 0, duration: 1.4, ease: 'power3.out' });
      gsap.to(conds, { opacity: 1, scale: 1, duration: 0.9, stagger: 0.15, ease: 'back.out(1.4)', delay: 0.4 });
      // slow ring spin
      gsap.to(ring, { rotate: 360, duration: 60, repeat: -1, ease: 'none' });
    }
  });

  gsap.from(split, {
    opacity: 0, y: 50, duration: 1,
    scrollTrigger: { trigger: split, start: 'top 80%' }
  });
  exceptions.forEach((e,i)=>{
    gsap.from(e, {
      opacity: 0, x: i === 0 ? -40 : 40, duration: 0.8,
      scrollTrigger: { trigger: e, start: 'top 85%' }
    });
  });
})();

/* ============ ELEMENTS — stagger + tetra reveal ============ */
(function elementsReveal(){
  const elems = document.querySelectorAll('.elem');
  elems.forEach((el, i)=>{
    gsap.from(el, {
      opacity: 0, y: 40, duration: 0.8, delay: i*0.06,
      scrollTrigger: { trigger: '.elem-grid', start: 'top 80%' },
      onComplete: ()=> el.classList.add('in')
    });
  });
  const tetra = document.querySelector('.tetra-stage');
  if (tetra){
    gsap.from('.tetra-svg .ox', {
      opacity: 0, scale: 0, duration: 0.8, stagger: 0.15,
      scrollTrigger: { trigger: tetra, start: 'top 75%' }
    });
    gsap.from('.tetra-svg .tetra-si', {
      opacity: 0, scale: 0, duration: 1,
      scrollTrigger: { trigger: tetra, start: 'top 75%' }, delay: 0.6
    });
    gsap.from('.tetra-svg .tetra-edges line', {
      strokeDashoffset: 200, strokeDasharray: 200, duration: 1.2, stagger: 0.1,
      scrollTrigger: { trigger: tetra, start: 'top 75%' }, delay: 0.3
    });
  }
})();

/* ============ BOWEN REACTOR — pinned with mineral crystallization ============ */
(function bowenReactor(){
  const sec = document.querySelector('.bowen-section');
  if (!sec) return;
  const tempEl = document.getElementById('bowen-temp');
  const phaseEl = document.getElementById('bowen-phase');
  const rockEl = document.getElementById('bowen-rock');
  const explainEl = document.getElementById('bowen-explain-text');
  const therm = document.getElementById('therm-fill');
  const marker = document.getElementById('therm-marker');
  const bg = document.getElementById('bowen-bg');
  const rungs = sec.querySelectorAll('.rung');

  const tempStart = 1600, tempEnd = 600;

  deferPin(() => {
   ScrollTrigger.create({
    trigger: sec,
    start: 'top top',
    end: '+=2400',
    pin: true,
    pinSpacing: true,
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: (self)=>{
      const p = self.progress; // 0 → 1
      const T = Math.round(tempStart - (tempStart - tempEnd) * p);
      tempEl.textContent = T + ' °C';
      // thermometer
      const fillPct = (1 - (T - tempEnd) / (tempStart - tempEnd)) * 0; // we want full at high temp
      const fillH = ((T - tempEnd) / (tempStart - tempEnd)) * 100;
      therm.style.height = fillH + '%';
      marker.style.bottom = fillH + '%';
      // background hue/brightness
      const hueShift = 200 * p;
      const bri = 1 - p*0.7;
      bg.style.filter = `hue-rotate(${hueShift}deg) brightness(${bri})`;
      // activate rungs based on temperature
      let activeRung = -1;
      rungs.forEach((r, i)=>{
        const rt = parseInt(r.dataset.t, 10);
        if (T <= rt + 50){
          r.classList.add('crystallized');
          activeRung = i;
        } else {
          r.classList.remove('crystallized');
          r.classList.remove('active');
        }
      });
      if (activeRung >= 0){
        rungs.forEach(r => r.classList.remove('active'));
        rungs[activeRung].classList.add('active');
        const r = rungs[activeRung];
        phaseEl.textContent = r.dataset.phase;
        rockEl.textContent = r.dataset.rock;
        explainEl.textContent = r.dataset.text;
      } else {
        phaseEl.textContent = 'bazična magma';
        rockEl.textContent = 'peridotit';
        explainEl.textContent = 'Najbolj bazična magma. Bogata Fe in Mg. Olivin in Ca-plagioklaz prva kristalizirata pri ~1500 °C.';
      }
    }
   });
  });
})();

/* ============ P-T DIAGRAM — interactive draggable point ============ */
(function ptDiagram(){
  const graph = document.getElementById('pt-graph');
  if (!graph) return;
  const point = document.getElementById('pt-point');
  const nameEl = document.getElementById('pt-mineral-name');
  const descEl = document.getElementById('pt-mineral-desc');

  function getMineral(x, y){
    // x: 0..1 (T 400..800), y: 0..1 (P 1.0..0.0 from top to bottom)
    const T = 400 + x * 400;
    const P = 1.0 - y * 1.0;
    // simplified Al2SiO5 regions
    // Kyanite — high P, low/mid T (P > 0.4 GPa AND T < 500+ )
    // Sillimanite — high T (T > 600, low P)
    // Andalusite — low P, mid T
    let name, desc;
    if (P > 0.45 && T < 600 + (P-0.45)*400){
      name = 'Kianit';
      desc = 'Visok tlak, nizka do srednja temperatura. Pogosto v globokih conah regionalne metamorfoze. Al[6]Al[6][O|SiO₄].';
    } else if (T > 600 && P < 0.5 + (T-600)*0.002){
      name = 'Sillimanit';
      desc = 'Visoka temperatura. Pogost v visokostopenjski regionalni metamorfozi in v stiku z intruzijami. Al[6]Al[4][O|SiO₄].';
    } else {
      name = 'Andaluzit';
      desc = 'Nizek tlak, srednja temperatura. Pogosto v kontaktni metamorfozi v plitvih koridorjih. Al[6]Al[5][O|SiO₄].';
    }
    return { name, desc };
  }

  function update(clientX, clientY){
    const rect = graph.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    point.style.left = (x*100) + '%';
    point.style.top = (y*100) + '%';
    const m = getMineral(x, y);
    nameEl.textContent = m.name;
    descEl.textContent = m.desc;
  }
  graph.addEventListener('mousemove', (e) => update(e.clientX, e.clientY));
  graph.addEventListener('touchmove', (e) => { const t = e.touches[0]; update(t.clientX, t.clientY); e.preventDefault(); }, { passive: false });

  // initial position
  setTimeout(()=>{
    const rect = graph.getBoundingClientRect();
    update(rect.left + rect.width*0.3, rect.top + rect.height*0.3);
  }, 200);
})();

/* ============ DEPTH DIVE — pinned with stats + transformations ============ */
(function depthDive(){
  const sec = document.querySelector('.depth-section');
  if (!sec) return;
  const kmEl = document.getElementById('depth-km');
  const presEl = document.getElementById('depth-pressure');
  const densEl = document.getElementById('depth-density');
  const phaseEl = document.getElementById('depth-phase');
  const fill = document.getElementById('depth-bar-fill');
  const marker = document.getElementById('depth-marker');
  const markerLabel = document.getElementById('depth-marker-label');
  const dmineralTag = document.getElementById('depth-mineral-tag');
  const dmineralFact = document.getElementById('depth-mineral-fact');
  const dmineralSvg = document.getElementById('dmineral-svg');
  const grad = sec.querySelector('.depth-gradient');
  const finale = document.getElementById('depth-finale');

  const maxKm = 2900;
  const stages = [
    { km: 0, phase: 'skorja', mineral: 'olivin', tag: 'struktura olivina', fact: 'Si v tetraedru, KŠ = 4', color: 'hsl(200,80%,60%)' },
    { km: 35, phase: 'pod Mohovičevo diskontinuiteto', mineral: 'olivin', tag: 'zgornji plašč', fact: 'pirokseni, granat, olivin', color: 'hsl(180,70%,55%)' },
    { km: 410, phase: 'tranzicijska cona', mineral: 'wadsleyit', tag: 'wadsleyit', fact: 'Mg₂[Si]O₄, gostota 3.47 g/cm³', color: 'hsl(45,80%,60%)' },
    { km: 660, phase: 'spodnji plašč', mineral: 'ringwoodit', tag: 'ringwoodit', fact: 'spinelna struktura, gostota 3.55 g/cm³', color: 'hsl(28,80%,60%)' },
    { km: 1500, phase: 'globoki plašč', mineral: 'perovskit', tag: 'perovskit', fact: 'Si dobi KŠ = 6, izjemno gosto pakiranje', color: 'hsl(0,75%,55%)' },
    { km: 2900, phase: 'meja jedra', mineral: 'perovskit + magneziovistit', tag: 'D″ plast', fact: 'tlak ~136 GPa, prehod v zunanje jedro', color: 'hsl(340,80%,55%)' },
  ];

  function lerp(a,b,t){return a+(b-a)*t}
  function findStage(km){
    for (let i = stages.length-1; i >= 0; i--){
      if (km >= stages[i].km) return stages[i];
    }
    return stages[0];
  }

  deferPin(() => {
   ScrollTrigger.create({
    trigger: sec,
    start: 'top top',
    end: '+=2600',
    pin: true,
    pinSpacing: true,
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: (self)=>{
      const p = self.progress; // 0..1
      const km = Math.round(p * maxKm);
      // pressure ~ 0.03 GPa per km in crust, then averaged. Use simplified non-linear
      const pressure = (km * 0.045 + Math.pow(km/2900, 2) * 100).toFixed(1);
      // density: 2.8 → 5.5
      const density = lerp(2.8, 5.5, p).toFixed(2);
      kmEl.textContent = km.toLocaleString('sl-SI') + ' km';
      presEl.textContent = pressure + ' GPa';
      densEl.textContent = density + ' g/cm³';

      const stage = findStage(km);
      phaseEl.textContent = stage.phase;
      dmineralTag.textContent = stage.tag;
      dmineralFact.textContent = stage.fact;
      markerLabel.textContent = stage.tag;

      // bar fill
      fill.style.height = (p*100) + '%';
      marker.style.top = (p*100) + '%';

      // background gradient shift
      const hueShift = p * 80;
      grad.style.filter = `hue-rotate(${hueShift}deg) brightness(${1 - p*0.3})`;

      // mineral lattice morph (rotate + scale)
      if (dmineralSvg){
        const rot = p * 360;
        const sc = 1 + p * 0.3;
        dmineralSvg.style.transform = `rotate(${rot}deg) scale(${sc})`;
      }
      // show finale near end
      if (p > 0.85) finale.classList.add('show'); else finale.classList.remove('show');
    }
   });
  });
})();

/* ============ LIGHT LAB — effect switching ============ */
(function lightLab(){
  const crystal = document.getElementById('crystal');
  const lrTag = document.getElementById('lr-tag');
  const lrDesc = document.getElementById('lr-desc');
  const btns = document.querySelectorAll('.leffect');
  if (!crystal) return;

  const data = {
    sijaj: { tag: 'SIJAJ', desc: 'odboj svetlobe od površine — kovinski, nekovinski, biserni, masten, diamanten…' },
    dihroizem: { tag: 'DIHROIZEM', desc: 'mineral kaže različno barvo vzdolž dveh kristalografskih osi (turmalin).' },
    opalescence: { tag: 'OPALESCENCA', desc: 'biserni/mlečni sijaj — sipanje svetlobe skozi gosto pakirane kroglice silicija.' },
    iridescence: { tag: 'IRIDESCENCA', desc: 'kombinacija loma in uklona žarka — bornit, hematit, sfalerit.' },
    labradorescence: { tag: 'LABRADORESCENCA', desc: 'odboj svetlobe od tankih notranjih plasti + interferenca. Vrsta iridescence.' },
    asterism: { tag: 'ASTERIZEM', desc: '3, 4 ali 6 svetlih krakov, ki se sekajo na okroglih, gladkih kamnih (zvezdni safir).' },
    catseye: { tag: 'CHATOYANCY · MAČJE OKO', desc: 'svetel pas, ki se ob rotaciji premika — odboj svetlobe od vzporednih vlaken.' },
    fluorescence: { tag: 'FLUORESCENCA · UV', desc: 'mineral, izpostavljen UV svetlobi, oddaja vidno svetlobo. Ko izklopiš UV in svetloba ostane → fosforescenca.' },
  };

  btns.forEach(b => {
    b.addEventListener('click', ()=>{
      btns.forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      const e = b.dataset.effect;
      crystal.dataset.effect = e;
      lrTag.textContent = data[e].tag;
      lrDesc.textContent = data[e].desc;
    });
  });
})();

/* ============ MOHS — scratch tester + scale interaction ============ */
(function mohs(){
  const atk = document.getElementById('atk');
  const def = document.getElementById('def');
  const result = document.getElementById('st-result');
  const rungs = document.querySelectorAll('.mrung');
  if (!atk || !def) return;
  function update(){
    const a = parseInt(atk.value,10), d = parseInt(def.value,10);
    const aName = atk.options[atk.selectedIndex].text.split(' (')[0];
    const dName = def.options[def.selectedIndex].text.split(' (')[0];
    rungs.forEach(r => { r.classList.remove('attacker'); r.classList.remove('defender'); });
    rungs.forEach(r => {
      const h = parseInt(r.dataset.h,10);
      if (h === a) r.classList.add('attacker');
      if (h === d) r.classList.add('defender');
    });
    if (a > d) result.textContent = `${aName} opraska ${dName}.`;
    else if (a === d) result.textContent = `${aName} in ${dName} se vzajemno opraskata — enaka trdota.`;
    else result.textContent = `${aName} ne opraska ${dName}.`;
  }
  atk.addEventListener('change', update);
  def.addEventListener('change', update);
  update();
})();

/* ============ Original cleavage table overlay ============ */
(function origOverlay(){
  const overlay = document.getElementById('orig-overlay');
  if (!overlay) return;
  const img = document.getElementById('orig-img');
  const close = overlay.querySelector('.orig-close');
  const links = document.querySelectorAll('.reveal-orig');
  links.forEach(l => l.addEventListener('click', (e)=>{
    e.preventDefault();
    const which = l.dataset.orig;
    if (which === 'cleavage') img.src = 'images/cleavage_table.png';
    overlay.classList.add('open');
  }));
  close.addEventListener('click', ()=> overlay.classList.remove('open'));
  overlay.addEventListener('click', (e)=>{ if (e.target === overlay) overlay.classList.remove('open'); });
})();

/* ============ Mohs scale image overlay trigger (click rung 10) ============ */
document.querySelectorAll('.mrung').forEach(r => {
  r.addEventListener('click', ()=>{
    const overlay = document.getElementById('orig-overlay');
    const img = document.getElementById('orig-img');
    img.src = 'images/mohs_scale.png';
    overlay.classList.add('open');
  });
});

/* ============ NOTES DRAWER ============ */
(function notesDrawer(){
  const toggle = document.getElementById('notes-toggle');
  const drawer = document.getElementById('notes-drawer');
  const close = document.getElementById('notes-close');
  const body = document.getElementById('drawer-body');
  const tabs = document.querySelectorAll('.drawer-tabs button');

  // Content keyed by current section + tab
  const NOTES = {
    hero: {
      bistvo: `<h4>Začetek</h4><p>Mineralogija je veda o naravno nastalih, kristalno urejenih trdnih snoveh. Vsaka sekcija na tej strani je izpeljana iz tvojih zapiskov in jih ohranja kot vir.</p>`,
      vec: `<h4>Kako uporabljati</h4><p>Scrollaj počasi. Pinned sekcije (Bragg, Bowen, Globina, Light lab) se odprejo postopoma — vsak premik scroll-a pomeni nov korak v razlagi. Na vsaki sekciji ta drawer prikaže <em>Bistvo</em>, <em>Več</em>, <em>Originalno</em> in <em>Kviz</em>.</p>`,
      original: `<h4>Iz tvojih zapiskov</h4><p>Dokument vsebuje šest poglavij: <em>uvod</em>, <em>nastanek mineralov</em>, <em>lastnosti mineralov</em>, <em>kristalna in mineralna kemija</em>, <em>izračun mineralne formule</em>, <em>klasifikacija mineralov</em>.</p>`,
      kviz: `<h4>Razgrevanje</h4><ol><li>Kaj loči mineral od mineraloida?</li><li>Kaj pomeni, da je sestava mineralov "stalna toda ne fiksna"?</li></ol>`,
    },
    history: {
      bistvo: `<h4>Bistvo</h4><ul><li>2000 let opazovanja kamnov — od Aristotela do rentgenske difrakcije.</li><li>Steno (1669) → prvi zakon kristalografije.</li><li>Bravais (1849) → 14 mrež za vsako urejeno snov.</li><li>Bragg (1914) → svetloba kot lestev v notranjo strukturo: <code>nλ = 2d sinθ</code>.</li></ul>`,
      vec: `<h4>Več</h4><p>Steno je opazil, da so <em>koti med ploskvami iste vrste kristala stalni</em> ne glede na velikost. To je prvi resni dokaz, da imajo minerali notranjo urejenost. Stoletje pozneje je Haüy predlagal, da so kristali sestavljeni iz ponovljivih gradnikov. Laue je leta 1912 prvi dokazal periodično strukturo z rentgenom, leta 1914 sta Bragga to matematično zapisala.</p>`,
      original: `<h4>Originalno (zapiski)</h4><p>prvi mineraloški zapisi: Aristotel <em>Meteorologica</em>, Theophrastus <em>De Mineralibus</em>, Plinij <em>Naturalis Historia</em>. Novejši: Agricola <em>De Re Metallica</em> (1556), Steno (1669), Haüy (1784), Bravais (1849), Laue (1912), Bragg (1914), sodobna mineralogija od 1960.</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Kdo je formuliral 1. zakon kristalografije?</li><li>Kaj povezuje Braggov zakon?</li><li>Koliko Bravaisovih mrež je v 3D?</li></ol>`,
    },
    bragg: {
      bistvo: `<h4>Bistvo</h4><p><code>nλ = 2d sinθ</code></p><ul><li>n — celo število (red ojačitve)</li><li>λ — valovna dolžina rentgenskega žarka</li><li>d — razdalja med kristalnimi ravninami</li><li>θ — kot, pri katerem nastane ojačitev</li></ul><p>Ko enakost velja, sta odbita žarka v fazi in se ojačita — to dobimo kot signal in iz njega izračunamo strukturo.</p>`,
      vec: `<h4>Več</h4><p>Vsak mineral ima edinstveno množico <em>d</em>-vrednosti. Z difrakcijskim posnetkom (XRD vzorec) lahko mineral nedvoumno določiš. To je še danes osnovna metoda za identifikacijo neznanih mineralov v laboratoriju.</p>`,
      original: `<h4>Originalno</h4><p>1912 → Max von Laue prvi dokaže, da se rentgenski žarki uklanjajo na kristalih (ukloni specifični za posamezne kristale — identifikacija); potrdi periodičnost mineralov. 1914 → W.H. in W.L. Bragg formulirata zakon, ki povezuje valovne dolžine žarkov, razdalje med ploskvami in uklanjanje žarkov.</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Zapiši Braggov zakon.</li><li>Kaj pomeni <em>d</em>?</li><li>Zakaj je ta zakon temelj XRD analize?</li></ol>`,
    },
    mineral: {
      bistvo: `<h4>Pet pogojev</h4><ul><li>naravna snov</li><li>homogena, trdna</li><li>anorganski izvor (z izjemami)</li><li>stalna, a ne fiksna sestava</li><li>urejena kristalna struktura</li></ul>`,
      vec: `<h4>Več</h4><p><em>Mineraloid</em> ne zadošča vsem pogojem (živo srebro, naravni led). <em>Amorfni minerali</em> so trdne snovi z neurejeno strukturo — obsidian, steklo, opal. Skupina karbonatov (CaCO₃), grafit in diamant (C) ter mineralna goriva so primeri mineralov organskega izvora.</p><p>Razlika med mineralom in kristalom: kristal je opisan zgolj po notranji urejenosti, mineral pa po sestavi + strukturi + naravnem nastanku. <em>Vsak mineral je kristal, ni pa vsak kristal mineral.</em></p>`,
      original: `<h4>Originalno</h4><p>naravna snov (naravni/sintetični minerali) · homogena, trdna snov (enotna kemična sestava in zgradba) · anorganski izvor (izjemoma organski … CaCO₃, S, FeO, mineralna goriva, premog-grafit-diamant) · stalna toda ne fiksna kemična sestava (vedno pripadajo isti kemijski skupini, osnovna kristalna zgradba je enaka — vendar se lahko določeni elementi v mreži nadomeščajo) · urejena notranja kristalna struktura (kristalna mreža).</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Naštej pet pogojev mineralnosti.</li><li>Kaj je mineraloid?</li><li>Ali je opal mineral?</li></ol>`,
    },
    elements: {
      bistvo: `<h4>Bistvo</h4><p>8 elementov (O, Si, Al, Fe, Ca, Na, Mg, K) gradi več kot 90 % vseh mineralov. Silikatni tetraeder <em>[SiO₄]⁴⁻</em> je osnovni gradnik 96 % skorje.</p>`,
      vec: `<h4>Več</h4><p>Kisik prevladuje po masi in volumnu. Vse drugo se v glavnem prilega praznine med kisikovimi atomi. Si je v sredini tetraedra, kationi (Al, Fe, K, Mg) povezujejo sosednje tetraedre. Načini povezovanja: nezo-, soro-, ciklo-, ino-, filo-, tektosilikati.</p><p>Minerale zapisujemo s kemijsko formulo. Vedno so električno nevtralni — če kation in anion nimata enakega skupnega naboja, mora biti naboj kompenziran drugje v mreži.</p>`,
      original: `<h4>Originalno</h4><p>več kot 90 % je iz 8 elementov (O, Si, Al, Fe, Ca, Na, Mg, K). Minerale zapisujemo s kemičnimi formulami. Vedno električno nevtralni. Kaminotvorni minerali: kremen, kalcit, dolomit, ortoklaz, plagioklaz, pirokseni, amfiboli, muskovit, biotit, halit, sadra, olivin — 20 najpogostejših je 90 % skorje.</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Kateri element gradi največji delež mase skorje?</li><li>Kakšen je naboj tetraedra SiO₄?</li><li>Kaj je razlika med silikatnimi in nesilikatnimi minerali?</li></ol>`,
    },
    bowen: {
      bistvo: `<h4>Bistvo</h4><ul><li>Magma se ohlaja od 1600 °C do 600 °C.</li><li>Minerali kristalizirajo po vrstnem redu: olivin → piroksen → hornblenda → biotit → K-glinenec / muskovit / kremen.</li><li>Plagioklazi gredo od Ca-bogatih (anortit) do Na-bogatih (albit).</li><li>Bazična magma = manj viskozna, manj eksplozivna. Kisla = bolj viskozna, bolj eksplozivna.</li></ul>`,
      vec: `<h4>Več</h4><p>Bowenova reakcijska serija ima dve veji:</p><ul><li><em>Diskontinuirana</em> (mafična stran) — olivin reagira z magmo in se spremeni v piroksen, ta v hornblendo, ta v biotit. Strukture so popolnoma drugačne.</li><li><em>Kontinuirana</em> (plagioklazi) — sestava se postopoma spreminja od Ca-bogate do Na-bogate; struktura ostane ista, le razmerje različno.</li></ul><p>Na koncu sledita <em>pegmatitna faza</em> (veliki kristali iz zadnjih ostankov magme) in <em>hidrotermalna faza</em> (vroče raztopine v razpokah, ki orudijo v žilah).</p>`,
      original: `<h4>Originalno</h4><p>kristalizacija iz magme — večina mineralov. Glavni: glinenci, kremen, pirokseni, amfiboli, sljude. Postopek: ohlajanje taline → kristalizacija. Velikost kristalov odvisna od hitrosti ohlajanja, količine plinov, sestave magme. Bolj bazična = manj viskozna = manj eksplozivna. Magmatska diferenciacija — najprej kristalijo minerali z višjim tališčem, magma se bogati z oksidi z nižjo T tališča.</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Kateri mineral kristalizira prvi po Bowenu?</li><li>Kateri zadnji?</li><li>Kakšna je razlika med kontinuirano in diskontinuirano serijo?</li></ol>`,
    },
    metamorph: {
      bistvo: `<h4>Bistvo</h4><p>Pri povišanem tlaku in/ali temperaturi minerali niso več stabilni — nastanejo novi. Tipični metamorfni minerali: <em>granat, sillimanit, andaluzit, kianit</em>. Iz mineralov v kamnini lahko razberemo pogoje pri katerih je nastala.</p>`,
      vec: `<h4>Več</h4><p>Tipi metamorfoze:</p><ul><li><em>kontaktna</em> — stik intruzije z okoliško kamnino, predvsem zaradi T</li><li><em>regionalna</em> — visok T in P na velikih območjih (med nastajanjem gorovja)</li><li><em>progradna</em> — P in T naraščata (pogrezanje)</li><li><em>retrogradna</em> — P in T padata (dviganje)</li></ul><p>Lahkohlapne komponente (voda, CO₂) so katalizatorji: pospešujejo reakcije, imajo veliko mobilnost. Dehidracija = odstranitev vode, dekarbonizacija = odstranitev CO₂. Če je v kamnini veliko vode, lahko spremeni njeno sestavo (metasomatoza).</p>`,
      original: `<h4>Originalno</h4><p>povišanje T in/ali P (minerali niso več stabilni → nastanejo novi). Metamorfni minerali: granat, sillimanit, andaluzit, kianit. Iz mineralov v kamnini lahko razberemo pogoje, pri katerih je nastala. Izokemične reakcije (sestava ostane ista) vs. metasomatoza. Kontaktna vs. regionalna. Progradna vs. retrogradna. Vloga fluidov, dehidracija, dekarbonizacija.</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Kateri Al₂SiO₅ polimorf je stabilen pri visokem tlaku?</li><li>Kaj je metasomatoza?</li><li>Razlika med progradno in retrogradno metamorfozo?</li></ol>`,
    },
    depth: {
      bistvo: `<h4>Bistvo</h4><ul><li>S tlakom narašča gostota in koordinacijsko število (KŠ).</li><li>Pri ~410 km: olivin → wadsleyit (gostejša struktura).</li><li>Pri ~660 km: ringwoodit → perovskit. Si dobi KŠ = 6.</li><li>Kimberliti (vulkanske eksplozije) prinesejo na površje koščke globokega plašča, pogosto z diamanti.</li></ul>`,
      vec: `<h4>Več</h4><p>Sestavo zgornjega dela plašča sklepamo iz kimberlitov in dvignjenih delov subducirane kontinentalne skorje. Sestava globljih delov plašča je neznana. Gostota mineralov je mnogo večja kot v skorji zaradi sprememb v pakiranju atomov in v sestavi (težji elementi). Višji P = večje KŠ.</p><p>Globina ~410 km: Mg₂[Si]O₄ (olivin, ρ=3.22) → Mg₂[Si]O₄ wadsleyit (ρ=3.47). Globina ~520 km: → ringwoodit (ρ=3.55). Globina >660 km: Si[4]→Si[6], olivin in piroksen → perovskit (CaTiO₃-tip) + magneziovistit.</p>`,
      original: `<h4>Originalno</h4><p>mineralne reakcije v ultravisokotlačnih pogojih (UHP). Sestavo zgornjega plašča sklepamo iz kimberlitov. Sestava globljih delov plašča je neznana. Gostota mineralov je mnogo večja kot v skorji (spremembe v pakiranju atomov in v sestavi — težji elementi) + višji P = večje KŠ. 410 km: piroksen → granat. >660 km: Si[4] → Si[6]: olivin in piroksen → perovskit (CaTiO₃) in magneziovistit.</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Kaj se zgodi pri 410 km globini?</li><li>Kaj je kimberlit?</li><li>Kakšno KŠ ima Si v perovskitu?</li></ol>`,
    },
    light: {
      bistvo: `<h4>Bistvo</h4><p>Lastnosti, ki temeljijo na interakciji s svetlobo: <em>sijaj</em>, <em>barva</em>, <em>barva črte</em>, <em>prosojnost</em>, <em>luminiscenca</em>, optični fenomeni.</p>`,
      vec: `<h4>Več</h4><ul><li><em>Sijaj</em> — kovinski, polkovinski, nekovinski (steklast, smolnat, masten, biserni, svilnat, diamantni, voščen).</li><li><em>Barva</em> — alokromatski (barvo daje primes — kremen) vs. idiokromatski (bistveni element — malahit, turkiz, žveplo).</li><li>Selektivna absorpcija → dihroizem, trihroizem, pleohroizem.</li><li>Igre barv: interferenca, uklon (difrakcija), opalescenca, iridescenca, labradorescenca, asterizem, aventurescenca, mačje oko.</li><li><em>Luminiscenca</em> — fluorescenca (med UV obsevanjem), fosforescenca (po odstranitvi vira), termoluminiscenca, triboluminiscenca.</li><li><em>Prosojnost</em> — prozoren / prosojen / opak.</li><li><em>Barva črte</em> — barva minerala v prašni obliki, bolj zanesljiva kot zunanja barva.</li></ul>`,
      original: `<h4>Originalno</h4><p>Sijaj: kovinski / polkovinski / nekovinski. Barva: alokromatski (primes) vs. idiokromatski (bistveni mineral daje barvo). Selektivna absorpcija: dihroizem (2 osi), trihroizem (3 osi), pleohroizem (mikroskop). Igre barv: interferenca, difrakcija, opalescenca, iridescenca, labradorescenca, catoyancy (mačje oko), asterizem (3, 4, 6 krakov), aventurescenca. Luminiscenca: fluorescenca, fosforescenca, termoluminiscenca, triboluminiscenca.</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Razlika med fluorescenco in fosforescenco?</li><li>Kaj je dihroizem?</li><li>Kateri mineral kaže labradorescenco?</li></ol>`,
    },
    mohs: {
      bistvo: `<h4>Bistvo</h4><p>Mohsova lestvica je relativna — diamant (10) je daleč nad korundom (9). <em>Razkolnost</em> je lomljenje po notranjih ravninah šibkosti. Stopnje: odlična → dobra → jasna → slaba → odsotna.</p>`,
      vec: `<h4>Več</h4><p>Trdota = sposobnost upiranja praskanju. Mohsova lestvica je urejena: vsak višji mineral opraska vsakega nižjega. Diagonalno: nohti ~2.5, kovanec ~3.5, žebelj ~4.5, steklo / nož ~5.5, keramična ploščica ~6.5.</p><p>Razkolnost odvisno od smeri in kotov — koti so značilni in diagnostični. Lom: školjkast (kremen), nepravilen, vlaknat. Razkolnost je kot čokolada po že narejenih črtah — vzporedno z atomskimi ravninami s šibkimi vezmi.</p>`,
      original: `<h4>Originalno</h4><p>lom (če mineral nima razkolnosti): nepravilen (nazobčan, vlaknat) — kremen, školjkast. Lomljenje vzdolž ploskev šibkosti (vzporedno atomskim ravninam, šibke vezi, večja razdalja). Stopnje razkolnosti: odlična/popolna (sljuda), dobra (kalcit), jasna (glinenec), slaba/šibka (žveplo), odsotna (kremen). Mohsova lestvica (relativna trdnost) — ni linearna.</p>`,
      kviz: `<h4>Kviz</h4><ol><li>Kateri mineral ima trdoto 7 po Mohsu?</li><li>Razlika med razkolnostjo in lomom?</li><li>Ali kalcit opraska fluorit?</li></ol>`,
    },
    finale: {
      bistvo: `<h4>Bistvo</h4><p>Mineralogija povezuje atomsko strukturo z makroskopskimi lastnostmi. Vse — od barve do trdote — izhaja iz tega, kako so atomi razporejeni in kako se vežejo.</p>`,
      vec: `<h4>Več</h4><p>Naslednji korak: kristalna kemija (kemijske vezi, trdne raztopine, izločnine), izračun mineralne formule iz ut. % in mol. %, fazni diagrami (eno-, dvo-, multikomponentni), klasifikacija mineralov.</p>`,
      original: `<h4>Originalno</h4><p>Vsa vsebina te strani je destilirana iz tvojih zapiskov o mineralogiji. Stran ohranja originalne slike, diagrame in razlage iz dokumenta.</p>`,
      kviz: `<h4>Final exam</h4><ol><li>Olivin: kateri Si KŠ?</li><li>Kateri silikatni tip ima največ kovalentnih vezi?</li><li>Zakaj je sljuda razkolna v eni smeri?</li><li>Kateri kation tipično kompenzira Al³⁺ v plagioklazih?</li><li>Pri katerem tlaku/temperaturi je stabilen sillimanit?</li></ol>`,
    },
  };

  let currentSection = 'hero';
  let currentTab = 'bistvo';

  function render(){
    const sec = NOTES[currentSection] || NOTES.hero;
    body.innerHTML = sec[currentTab] || sec.bistvo;
  }

  // Track which section is in view (IntersectionObserver, not ScrollTrigger)
  const drawerObserver = new IntersectionObserver((entries) => {
    let best = null, bestDist = Infinity;
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const r = e.target.getBoundingClientRect();
      const center = r.top + r.height / 2;
      const dist = Math.abs(center - window.innerHeight / 2);
      if (dist < bestDist){ bestDist = dist; best = e.target; }
    });
    if (best){
      currentSection = best.dataset.section;
      if (drawer.getAttribute('aria-hidden') === 'false') render();
    }
  }, { threshold: [0, 0.25, 0.5, 0.75, 1], rootMargin: '-30% 0px -30% 0px' });
  document.querySelectorAll('.section[data-section]').forEach(sec => drawerObserver.observe(sec));

  toggle.addEventListener('click', ()=>{
    const open = drawer.getAttribute('aria-hidden') === 'false';
    drawer.setAttribute('aria-hidden', open ? 'true' : 'false');
    if (!open) render();
  });
  close.addEventListener('click', ()=> drawer.setAttribute('aria-hidden','true'));
  tabs.forEach(t => t.addEventListener('click', ()=>{
    tabs.forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    currentTab = t.dataset.tab;
    render();
  }));
  render();
})();

/* ============ Force refresh on every layout change that could shift sections ============ */
// 1. After each image loads (lazy-loaded images can shift sections after pin calc)
document.querySelectorAll('img').forEach(img => {
  if (img.complete) return;
  img.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  img.addEventListener('error', () => ScrollTrigger.refresh(), { once: true });
});
// 2. After window load (covers fonts + remaining assets)
window.addEventListener('load', ()=>{
  setTimeout(()=> ScrollTrigger.refresh(), 100);
  setTimeout(()=> ScrollTrigger.refresh(), 500);
  setTimeout(()=> ScrollTrigger.refresh(), 1200);
});
// 3. When fonts are ready (Instrument Serif loads async and changes line heights)
if (document.fonts && document.fonts.ready){
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
// 4. Resize handler (debounced via gsap)
let _rt;
window.addEventListener('resize', ()=>{
  clearTimeout(_rt);
  _rt = setTimeout(()=> ScrollTrigger.refresh(), 150);
});
