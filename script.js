(() => {
  const revealItems = document.querySelectorAll('.section-index, .note-body, .tokyo-title, .manga-intro, .panels, .sound-content, .film-frame, .cinema-copy, .final-content');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { threshold: 0.13 });
    revealItems.forEach(item => { item.classList.add('reveal'); observer.observe(item); });
  }

  const button = document.getElementById('playButton');
  const player = document.querySelector('.player');
  const fill = document.getElementById('progressFill');
  const track = document.getElementById('progressTrack');
  const clock = document.getElementById('trackClock');
  const volume = document.getElementById('volume');
  let context, master, oscillators = [], playing = false, startedAt = 0, elapsed = 0, raf;
  const duration = 150;
  const format = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

  function buildSound() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    context = context || new Audio();
    master = context.createGain(); master.gain.value = Number(volume.value) / 100 * 0.13; master.connect(context.destination);
    const tones = [[110, .22], [164.81, .07], [220, .045], [329.63, .018]];
    oscillators = tones.map(([frequency, level], i) => {
      const osc = context.createOscillator(), gain = context.createGain(), filter = context.createBiquadFilter();
      osc.type = i === 0 ? 'sine' : 'triangle'; osc.frequency.value = frequency; osc.detune.value = i % 2 ? -5 : 4;
      filter.type = 'lowpass'; filter.frequency.value = 520; gain.gain.value = 0;
      osc.connect(filter); filter.connect(gain); gain.connect(master); osc.start();
      gain.gain.setTargetAtTime(level, context.currentTime, 2.8);
      return { osc, gain, base: level };
    });
    return true;
  }
  function update() {
    if (!playing) return;
    elapsed = Math.min(duration, context.currentTime - startedAt);
    const percent = elapsed / duration * 100;
    fill.style.width = `${percent}%`; track.setAttribute('aria-valuenow', String(Math.round(percent))); clock.textContent = format(elapsed);
    oscillators.forEach(({ osc }, i) => { osc.frequency.setTargetAtTime([110, 164.81, 220, 329.63][i] * (1 + Math.sin(elapsed / 9 + i) * .012), context.currentTime, 2); });
    if (elapsed >= duration) { elapsed = 0; fill.style.width = '0%'; track.setAttribute('aria-valuenow', '0'); clock.textContent = '00:00'; stop(); return; }
    raf = requestAnimationFrame(update);
  }
  function stop() {
    if (!playing) return;
    playing = false; cancelAnimationFrame(raf);
    if (master && context) master.gain.setTargetAtTime(0, context.currentTime, .35);
    setTimeout(() => { oscillators.forEach(({ osc }) => { try { osc.stop(); } catch (_) {} }); oscillators = []; }, 1100);
    player.classList.remove('is-playing'); button.setAttribute('aria-label', 'Play ambient sound'); button.setAttribute('aria-pressed', 'false');
  }
  button.addEventListener('click', async () => {
    if (playing) { stop(); return; }
    if (!buildSound()) { clock.textContent = 'UNAVAILABLE'; return; }
    await context.resume(); master.gain.setTargetAtTime(Number(volume.value) / 100 * 0.13, context.currentTime, .45);
    playing = true; startedAt = context.currentTime - elapsed; player.classList.add('is-playing');
    button.setAttribute('aria-label', 'Pause ambient sound'); button.setAttribute('aria-pressed', 'true'); update();
  });
  volume.addEventListener('input', () => { if (master && context) master.gain.setTargetAtTime(Number(volume.value) / 100 * 0.13, context.currentTime, .12); });
  function seek(event) {
    const rect = track.getBoundingClientRect(), fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    elapsed = fraction * duration; fill.style.width = `${fraction * 100}%`; track.setAttribute('aria-valuenow', String(Math.round(fraction * 100))); clock.textContent = format(elapsed);
    if (playing) { startedAt = context.currentTime - elapsed; cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }
  }
  track.addEventListener('click', seek);
  track.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); elapsed = Math.max(0, Math.min(duration, elapsed + (event.key === 'ArrowRight' ? 5 : -5))); fill.style.width = `${elapsed / duration * 100}%`; track.setAttribute('aria-valuenow', String(Math.round(elapsed / duration * 100))); clock.textContent = format(elapsed); if (playing) { startedAt = context.currentTime - elapsed; cancelAnimationFrame(raf); raf = requestAnimationFrame(update); } }
  });
})();
