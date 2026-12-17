/* Slide control in the Hardware section. A click, tap, or keyboard
   activation opens the Outpost page. A drag redirects only once the thumb
   reaches the right end of the track; an earlier release returns it. */
(function () {
  var link = document.querySelector("[data-explore]");
  if (!link) return;

  var thumb = link.querySelector(".hub-explore__thumb");
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var threshold = 1;
  var progress = 0;
  var active = false;
  var dragging = false;
  var suppressClick = false;
  var leaving = false;
  var pointerId = null;
  var startX = 0;
  var startY = 0;
  var frame = 0;

  function setProgress(value) {
    progress = Math.max(0, Math.min(1, value));
    link.style.setProperty("--explore", progress.toFixed(3));
  }

  function stopTween() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    link.classList.remove("is-returning");
  }

  function go() {
    if (leaving) return;
    leaving = true;
    stopTween();
    setProgress(1);
    window.location.assign(link.href);
  }

  function settleHome() {
    stopTween();
    if (motion.matches || progress === 0) {
      setProgress(0);
      return;
    }
    var from = progress;
    var started = 0;
    var duration = 280;
    link.classList.add("is-returning");
    function tick(now) {
      if (!started) started = now;
      var t = Math.min(1, (now - started) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      setProgress(from * (1 - eased));
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        frame = 0;
        link.classList.remove("is-returning");
      }
    }
    frame = requestAnimationFrame(tick);
  }

  function place(clientX) {
    var track = link.getBoundingClientRect();
    var knob = thumb.offsetWidth;
    var inset = (track.height - knob) / 2;
    var max = Math.max(1, track.width - knob - inset * 2);
    var x = clientX - track.left - inset - knob / 2;
    setProgress(x / max);
  }

  link.addEventListener("pointerdown", function (event) {
    if (event.button !== 0 || leaving) return;
    stopTween();
    active = true;
    dragging = false;
    suppressClick = false;
    startX = event.clientX;
    startY = event.clientY;
    pointerId = event.pointerId;
    try {
      link.setPointerCapture(event.pointerId);
    } catch (err) {
      /* Synthetic pointer events cannot always be captured. */
    }
  });

  link.addEventListener("pointermove", function (event) {
    if (!active || event.pointerId !== pointerId || leaving) return;
    var dx = event.clientX - startX;
    var dy = event.clientY - startY;
    if (!dragging) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) <= Math.abs(dy)) return;
      dragging = true;
      link.classList.add("is-dragging");
    }
    event.preventDefault();
    place(event.clientX);
    if (progress >= threshold) go();
  });

  function endPointer(event) {
    if (!active || event.pointerId !== pointerId) return;
    active = false;
    pointerId = null;
    link.classList.remove("is-dragging");
    if (dragging && !leaving) {
      suppressClick = true;
      if (progress >= threshold) go();
      else settleHome();
    }
    dragging = false;
  }

  link.addEventListener("pointerup", endPointer);
  link.addEventListener("pointercancel", function (event) {
    if (!active || event.pointerId !== pointerId) return;
    active = false;
    pointerId = null;
    dragging = false;
    link.classList.remove("is-dragging");
    if (!leaving) settleHome();
  });

  link.addEventListener("click", function (event) {
    if (suppressClick || leaving) {
      event.preventDefault();
      suppressClick = false;
    }
  });

  link.addEventListener("keydown", function (event) {
    if (event.key !== " " && event.key !== "Spacebar") return;
    event.preventDefault();
    go();
  });

  link.addEventListener("dragstart", function (event) {
    event.preventDefault();
  });

  setProgress(0);
})();
