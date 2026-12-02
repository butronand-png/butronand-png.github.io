/* Abanico 3D: gira solo sobre su eje. Con el mouse encima se detiene, se arrastra para girarlo
   (con inercia) y cada hoja es un enlace. createSpin() es lógica pura (se prueba con node). */
(function (root) {
  'use strict';

  // ---------- Giro: automático, se detiene con el mouse encima, se arrastra y tiene inercia ----------
  // Solo cambia phi (el giro sobre su eje); la inclinación del abanico nunca se mueve.
  function createSpin(opts) {
    opts = opts || {};
    var auto = opts.autoSpeed === undefined ? -7.5 : opts.autoSpeed;   // grados por segundo
    var degPerPx = opts.degPerPx || 0.35;
    var tau = 0.45;          // segundos que tarda la velocidad en acercarse a su objetivo
    var maxSpeed = 720;      // tope de la inercia, en grados por segundo
    var lastX = 0, lastT = 0, dragV = 0;
    var spin = { phi: 0, v: auto, hovering: false, dragging: false };

    spin.hover = function (on) { spin.hovering = !!on; };

    spin.dragStart = function (x, t) {
      spin.dragging = true;
      lastX = x; lastT = t; dragV = 0;
    };

    spin.dragMove = function (x, t) {
      if (!spin.dragging) return;
      var d = (x - lastX) * degPerPx;
      spin.phi += d;
      var dt = (t - lastT) / 1000;
      if (dt > 0) dragV = 0.6 * (d / dt) + 0.4 * dragV;
      lastX = x; lastT = t;
    };

    spin.dragEnd = function (t) {
      if (!spin.dragging) return;
      spin.dragging = false;
      if (t - lastT > 100) dragV = 0;   // se quedó quieto antes de soltar: sin inercia
      spin.v = Math.max(-maxSpeed, Math.min(maxSpeed, dragV));
    };

    spin.tick = function (dtMs) {
      if (spin.dragging) return spin.phi;
      var dt = dtMs / 1000;
      var target = spin.hovering ? 0 : auto;
      spin.v += (target - spin.v) * (1 - Math.exp(-dt / tau));
      if (target === 0 && Math.abs(spin.v) < 0.5) spin.v = 0;   // con el mouse encima, quieto del todo
      spin.phi += spin.v * dt;
      return spin.phi;
    };

    return spin;
  }

  // ---------- Navegador ----------
  function mount(fan, options) {
    options = options || {};
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var period = options.period || 48000;   // una vuelta completa, en ms
    var spin = createSpin({ autoSpeed: reduce ? 0 : -360000 / period });
    var spinEl = fan.querySelector('.fan__spin');
    var caption = options.caption || null;
    var visible = true, raf = 0, lastTick = 0, drawn = NaN, down = null, dragged = false;

    function apply() {
      if (spin.phi === drawn) return;
      spinEl.style.transform = 'rotateY(' + spin.phi.toFixed(2) + 'deg)';
      drawn = spin.phi;
    }

    function loop(now) {
      raf = 0;
      if (!visible || document.hidden) { lastTick = 0; return; }
      spin.tick(lastTick ? Math.min(100, now - lastTick) : 16);
      lastTick = now;
      apply();
      raf = requestAnimationFrame(loop);
    }
    function play() { if (!raf) raf = requestAnimationFrame(loop); }

    function showCaption(card) {
      if (!caption) return;
      caption.textContent = card ? card.getAttribute('data-caption') : '';
      caption.classList.toggle('is-on', !!card);
    }

    // Mouse encima de una hoja: se detiene y dice a dónde lleva
    fan.addEventListener('pointerover', function (e) {
      var card = e.target.closest('.card');
      if (!card || e.pointerType !== 'mouse') return;
      spin.hover(true);
      showCaption(card);
    });
    fan.addEventListener('pointerout', function (e) {
      if (e.pointerType !== 'mouse' || spin.dragging) return;
      var to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.card');
      if (to && fan.contains(to)) return;
      spin.hover(false);
      showCaption(null);
    });

    // Arrastrar una hoja gira el abanico; si casi no se movió, cuenta como clic en el enlace
    fan.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || !e.target.closest('.card')) return;
      down = { x: e.clientX, y: e.clientY };
      dragged = false;
      spin.dragStart(e.clientX, performance.now());
      play();
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (Math.abs(e.clientX - down.x) > 6 || Math.abs(e.clientY - down.y) > 6) {
        if (!dragged) document.body.classList.add('is-dragging-fan');
        dragged = true;
      }
      spin.dragMove(e.clientX, performance.now());
    });
    function release(e) {
      if (!down) return;
      spin.dragEnd(performance.now());
      if (!dragged || reduce) spin.v = 0;   // un clic no lanza el abanico; sin inercia con movimiento reducido
      var over = e.pointerType === 'mouse' && e.target.closest && e.target.closest('.card');
      spin.hover(!!over && fan.contains(over));
      if (!over) showCaption(null);
      document.body.classList.remove('is-dragging-fan');
      down = null;
    }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    // Después de arrastrar no se abre el enlace
    fan.addEventListener('click', function (e) {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
    }, true);
    fan.addEventListener('dragstart', function (e) { e.preventDefault(); });

    document.addEventListener('visibilitychange', play);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        play();
      }).observe(fan);
    }
    apply();
    play();
  }

  var api = { createSpin: createSpin, mount: mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Fan = api;
})(this);
