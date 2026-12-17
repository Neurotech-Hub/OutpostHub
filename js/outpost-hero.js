/* Slow saturation pulse on the Learn more hero image. Reduced motion
   leaves the photograph at its native color. */
(function () {
  var img = document.querySelector("[data-outpost-hero-image] img");
  if (!img) return;

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var frame = 0;
  var started = 0;
  var period = 7500;
  var low = 0.34;
  var high = 1.7;

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    started = 0;
    img.style.filter = "";
  }

  function tick(now) {
    if (!started) started = now;
    var phase = ((now - started) % period) / period;
    var wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
    var saturation = low + (high - low) * wave;
    img.style.filter = "saturate(" + saturation.toFixed(3) + ")";
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    stop();
    if (motion.matches || document.hidden) return;
    frame = requestAnimationFrame(tick);
  }

  if (motion.addEventListener) motion.addEventListener("change", sync);
  else if (motion.addListener) motion.addListener(sync);
  document.addEventListener("visibilitychange", sync);
  sync();
})();
