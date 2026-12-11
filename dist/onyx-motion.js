(() => {
  const journey = document.querySelector('.journey');
  if (!journey) return;
  const stage = journey.querySelector('.stage-window');
  const film = journey.querySelector('.film');
  const slides = Array.from(film.querySelectorAll('.film-slide'));
  const rail = Array.from(film.querySelectorAll('.film-rail button'));
  const desktopMotion = matchMedia('(min-width:760px) and (prefers-reduced-motion:no-preference)');
  const ranges = [[0,0],[.34,.81],[1.05,1.49],[1.74,2.18],[2.42,2.87]];
  const travelUnits = 3.15;
  const animations = [];
  const identity = 'translate3d(0,0,0) scale(1)';
  let start = 0, distance = 1, nativeTimeline, pending = 0, active = -2;
  const key = (offset, styles) => ({offset:offset / travelUnits,...styles});

  function animate(element, frames) {
    const timing = nativeTimeline
      ? {timeline:nativeTimeline, rangeStart:'contain 0%', rangeEnd:'contain 100%', fill:'both'}
      : {duration:1000, fill:'both'};
    // Hold each photographed stage on either side of its transition.
    if (frames[0].offset > 0) frames.unshift({...frames[0], offset:0});
    if (frames[frames.length-1].offset < 1) frames.push({...frames[frames.length-1], offset:1});
    const animation = element.animate(frames, timing);
    if (!nativeTimeline) { animation.pause(); animation.currentTime = 0; }
    animations.push(animation);
  }

  function setActive(index) {
    if (index === active) return;
    active = index;
    film.inert = index < 0;
    film.toggleAttribute('data-active', index >= 0);
    slides.forEach((slide, i) => {
      slide.setAttribute('aria-hidden', String(index !== i));
      if (index === i) rail[i].setAttribute('aria-current', 'step');
      else rail[i].removeAttribute('aria-current');
    });
  }

  function update() {
    pending = 0;
    const p = Math.min(1, Math.max(0, (window.scrollY-start)/distance));
    if (!nativeTimeline) for (const animation of animations) animation.currentTime = 1000*p;
    let index = -1;
    ranges.forEach(([from,to],i) => { if (p*travelUnits >= from + (to-from)*.67) index = i; });
    setActive(index);
  }

  function schedule() {
    if (desktopMotion.matches && !pending) pending = requestAnimationFrame(update);
  }

  function measure() {
    start = journey.getBoundingClientRect().top + scrollY;
    distance = Math.max(1, journey.offsetHeight-stage.offsetHeight);
    if (desktopMotion.matches) update();
  }

  function setup() {
    animations.splice(0).forEach(a=>a.cancel());
    cancelAnimationFrame(pending); pending = 0;
    journey.classList.toggle('animated', desktopMotion.matches);
    if (!desktopMotion.matches) {
      film.inert = false; active = -2;
      film.removeAttribute('data-active');
      slides.forEach(slide=>slide.removeAttribute('aria-hidden'));
      return;
    }
    nativeTimeline = typeof ViewTimeline === 'function' && CSS.supports('animation-range: contain 0% contain 100%')
      ? new ViewTimeline({subject:journey,axis:'block'}) : null;

    slides.forEach((slide,i) => {
      const [from,to] = ranges[i];
      const img = slide.querySelector('img'), caption = slide.querySelector('figcaption');
      if (i === 0) {
        animate(img,[key(0,{transform:identity}),key(ranges[1][1],{transform:'scale(1.065)'})]);
        return;
      }
      const startTransform = 'translate3d(102%,0,0) scale(1)';
      animate(slide, [
        key(0,{transform:startTransform,opacity:0}),
        key(from,{transform:startTransform,opacity:0}),
        key(from+.055,{transform:'translate3d(91%,0,0) scale(1)',opacity:1,easing:'cubic-bezier(.2,.66,.22,1)'}),
        key(to,{transform:identity,opacity:1})
      ]);
      animate(img,[
        key(from,{transform:'translate3d(-9%,0,0) scale(1.26)'}),
        key(to,{transform:'translate3d(0,0,0) scale(1.01)'}),
        key(i===4?travelUnits:ranges[i+1][1],{transform:'translate3d(0,-1.4%,0) scale(1.075)'})
      ]);
      animate(caption, [
        key(from,{transform:'translate3d(0,35px,0)',opacity:0}),
        key(from+(to-from)*.53,{transform:'translate3d(0,35px,0)',opacity:0}),
        key(to,{transform:identity,opacity:1})
      ]);
    });
    measure();
  }

  rail.forEach((button,i) => button.addEventListener('click',() => {
    if (!desktopMotion.matches) return;
    window.scrollTo({top:start+distance*((ranges[i][1]+.07)/travelUnits),behavior:'smooth'});
  }));
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',measure);
  desktopMotion.addEventListener('change',setup);
  setup();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(journey.closest('main'));
})();

(() => {
  const services = document.querySelector('.service-stage');
  if (!services) return;
  const phone = matchMedia('(max-width:759px)');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const cards = [...services.querySelectorAll('article')];
  const slides = [...document.querySelectorAll('.film-slide')];
  const controls = document.createElement('div');
  controls.className = 'service-controls';
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Обрати послугу');
  const count = document.createElement('output');
  count.setAttribute('aria-live', 'off');
  const buttons = cards.map(card => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', card.querySelector('h3').textContent);
    nav.append(button);
    return button;
  });
  controls.append(nav, count);
  services.append(controls);

  function track(panels, buttons, showCount) {
    const host = panels[0].parentElement;
    const viewport = document.createElement('div');
    viewport.className = 'story-window';
    const strip = document.createElement('div');
    strip.className = 'story-strip';
    const positions = document.createElement('div');
    positions.className = 'story-stops';
    positions.setAttribute('aria-hidden','true');
    const stops = panels.map(() => {
      const stop = document.createElement('div');
      stop.className = 'story-stop';
      positions.append(stop);
      return stop;
    });
    let side = false, current = -1, frame = 0;
    function select(index) {
      if (current === index) return;
      current = index;
      panels.forEach((panel,i) => {
        panel.inert = side && i !== index;
        if (i === index) buttons[i].setAttribute('aria-current','step');
        else buttons[i].removeAttribute('aria-current');
      });
      if (showCount) count.textContent = (index + 1) + ' / ' + panels.length;
    }
    function paint() {
      frame = 0;
      if (!side) return;
      const h = viewport.offsetHeight;
      if (!h) return;
      const progress = Math.max(0,Math.min(panels.length-1,-host.getBoundingClientRect().top/h));
      strip.style.transform = 'translate3d(' + (-100 * progress) + '%,0,0)';
      select(Math.round(progress));
    }
    function schedule() {
      if (side && !frame) frame = requestAnimationFrame(paint);
    }
    const observer = new IntersectionObserver(entries => {
      if (!phone.matches || side) return;
      const visible = entries.find(e=>e.intersectionRatio >= .5);
      if (visible) select(panels.indexOf(visible.target));
    }, {threshold:[.5]});
    buttons.forEach((button,i) => button.addEventListener('click', () => {
      if (phone.matches) (side ? stops[i] : panels[i]).scrollIntoView({behavior:reduce.matches?'instant':'smooth',block:'start'});
    }));
    function configure() {
      observer.disconnect();
      current = -1;
      side = phone.matches && !reduce.matches;
      host.classList.toggle('side-story',side);
      if (side) {
        viewport.append(strip);
        strip.append(...panels);
        host.replaceChildren(positions,viewport);
        paint();
      } else {
        host.replaceChildren(...panels);
        panels.forEach(panel=>{panel.inert=false});
        if (phone.matches) panels.forEach(panel=>observer.observe(panel));
      }
    }
    addEventListener('scroll',schedule,{passive:true});
    addEventListener('resize',schedule);
    if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(host);
    phone.addEventListener('change', configure);
    reduce.addEventListener('change', configure);
    configure();
  }
  track(cards, buttons, true);
  track(slides, [...document.querySelectorAll('.film-rail button')], false);

  const approach = document.getElementById('approach');
  if (approach) {
    const sequence = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= .75) approach.classList.add('play-milestones');
        else if (entry.intersectionRatio <= .01) approach.classList.remove('play-milestones');
      }
    }, {threshold:[0,.01,.75]});
    approach.classList.add('milestones-ready');
    sequence.observe(approach);
  }

  const reveals = new Map();
  function reveal(items) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (reduce.matches || !entry.isIntersecting || (!phone.matches && !entry.target.closest('.team,.focus-areas'))) continue;
        const item = entry.target;
        const pair = item.matches('.focus-areas li,.team .people li');
        const delay = pair ? ([...item.parentNode.children].indexOf(item) % 2) * 85 : 0;
        reveals.get(item)?.cancel();
        const animation = item.animate([
          {opacity:.12, transform:'translateY(18px)'},
          {opacity:1, transform:'translateY(-2px)', offset:.73},
          {opacity:1, transform:'translateY(0)'}
        ], {duration:470,delay,easing:'ease-out',fill:'backwards'});
        reveals.set(item,animation);
      }
    }, {threshold:.2});
    items.forEach(item=>observer.observe(item));
    reduce.addEventListener('change',()=>{if (reduce.matches) reveals.forEach(a=>a.cancel())});
  }
  reveal(document.querySelectorAll('.focus-photo img,.focus-areas h2,.focus-areas li,.approach h2,.team-title,.team .portrait,.team .lead,.team .people li,.booking-cta h2,.booking-actions,.film-slide figcaption,.service-pairs h3,.service-pairs article p'));
})();
