
// Elora opening dive animation.
// Play Circle icon adapted from Solar Icons:
// https://www.svgrepo.com/svg/526104/play-circle/
// CC Attribution: https://www.svgrepo.com/page/licensing/#CC%20Attribution

(function () {
  var splash = document.getElementById('splash');
  if (!splash) return;

  // Respect reduced-motion preferences.
  if (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    typeof Path2D === 'undefined'
  ) {
    splash.remove();
    return;
  }

  // Once per session.
  var seen = false;

  try {
    seen = !!window.sessionStorage.getItem('elora-splash');

    if (!seen) {
      window.sessionStorage.setItem('elora-splash', '1');
    }
  } catch (e) {
    // Storage unavailable: play the opening.
  }

  if (seen) {
    splash.remove();
    return;
  }

  // Keep the page still until the opening finishes.
  document.documentElement.classList.add('opening');

  function unlock() {
    document.documentElement.classList.remove('opening');
  }

  // Solar Icons Play Circle SVG path.
  var MARK_D =
    'M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM10.6935 15.8458L15.4137 13.059C16.1954 12.5974 16.1954 11.4026 15.4137 10.941L10.6935 8.15419C9.93371 7.70561 9 8.28947 9 9.21316V14.7868C9 15.7105 9.93371 16.2944 10.6935 15.8458Z';

  var SETTLE_MS = 620;
  var HOLD_MS = 60;
  var DIVE_MS = 900;
  var MAX_STEP_MS = 34;

  var VIEWPORT = 24;
  var START_PX = 240;
  var RIM_PX = 2.5;
  var ZOOM = 90;

  function smooth(from, to, x) {
    var t = Math.min(
      1,
      Math.max(0, (x - from) / (to - from))
    );

    return t * t * (3 - 2 * t);
  }

  function bezier(x1, y1, x2, y2) {
    function at(a, b, t) {
      return (
        3 * a * t * Math.pow(1 - t, 2) +
        3 * b * t * t * (1 - t) +
        Math.pow(t, 3)
      );
    }

    return function (t) {
      if (t <= 0) return 0;
      if (t >= 1) return 1;

      var lo = 0;
      var hi = 1;

      for (var i = 0; i < 24; i++) {
        var mid = (lo + hi) / 2;

        if (at(x1, x2, mid) < t) {
          lo = mid;
        } else {
          hi = mid;
        }
      }

      return at(y1, y2, (lo + hi) / 2);
    };
  }

  var DIVE_EASE = bezier(0.6, 0, 0.85, 0.35);

  function drawDive(ctx, mark, w, h, progress) {
    var dv = DIVE_EASE(progress);

    // Match the splash icon's initial size.
    var base =
      Math.min(START_PX, Math.min(w, h) * 0.42) /
      VIEWPORT;

    var zoom =
      ZOOM * Math.max(1, Math.max(w, h) / 900);

    var s =
      base *
      1.05 *
      Math.exp(Math.log(zoom) * dv * dv);

    var window_ = smooth(0.04, 0.28, dv);
    var fade = 1 - smooth(0.8, 1, dv);

    ctx.clearRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);

    ctx.save();

    ctx.translate(
      w / 2 - (VIEWPORT / 2) * s,
      h / 2 - (VIEWPORT / 2) * s
    );

    ctx.scale(s, s);

    // White Play Circle.
    ctx.globalAlpha = 1 - window_;
    ctx.fillStyle = '#fff';
    ctx.fill(mark, 'evenodd');

    // The icon becomes a window onto the site.
    if (window_ > 0) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = window_;
      ctx.fillStyle = '#000';
      ctx.fill(mark, 'evenodd');

      ctx.globalCompositeOperation = 'source-over';
    }

    // White outline around the expanding window.
    if (fade > 0 && dv > 0) {
      ctx.globalAlpha = fade * Math.min(1, dv * 20);
      ctx.strokeStyle = '#fff';
      ctx.lineJoin = 'round';
      ctx.lineWidth = RIM_PX / s;
      ctx.stroke(mark);
    }

    ctx.restore();
  }

  function dive() {
    if (!splash.isConnected) return;

    // Keep the existing event name for compatibility.
    window.dispatchEvent(
      new CustomEvent('neptune:dive')
    );

    var canvas = document.createElement('canvas');

    canvas.id = 'splashCanvas';
    canvas.setAttribute('aria-hidden', 'true');

    canvas.style.cssText =
      'position:fixed;left:0;top:0;' +
      'z-index:2147483647;pointer-events:none;';

    var ctx = canvas.getContext('2d');

    if (!ctx) {
      splash.remove();
      unlock();
      return;
    }

    var vv = window.visualViewport;

    var width = vv ? vv.width : window.innerWidth;
    var height = vv ? vv.height : window.innerHeight;

    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';

    var ratio = Math.min(
      window.devicePixelRatio || 1,
      2
    );

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);

    ctx.setTransform(
      ratio, 0, 0, ratio, 0, 0
    );

    var mark = new Path2D(MARK_D);

    var progress = 0;
    var last = -1;

    function frame(now) {
      if (last >= 0) {
        progress +=
          Math.min(now - last, MAX_STEP_MS) /
          DIVE_MS;
      }

      last = now;

      if (progress >= 1) {
        canvas.remove();
        unlock();
        return;
      }

      drawDive(
        ctx,
        mark,
        width,
        height,
        progress
      );

      requestAnimationFrame(frame);
    }

    // Replace the splash with the canvas seamlessly.
    drawDive(ctx, mark, width, height, 0);

    document.body.appendChild(canvas);
    splash.remove();

    requestAnimationFrame(frame);
  }

  // Wait until settle, glint and first page frames finish.
  var settled = new Promise(function (resolve) {
    setTimeout(
      resolve,
      Math.max(
        0,
        SETTLE_MS + HOLD_MS - performance.now()
      )
    );
  });

  var drawn = new Promise(function (resolve) {
    requestAnimationFrame(function () {
      requestAnimationFrame(resolve);
    });
  });

  Promise.all([settled, drawn]).then(dive);

  // Safety fallback: never leave the page behind the splash.
  setTimeout(function () {
    if (splash.isConnected) {
      splash.remove();
    }

    var c = document.getElementById('splashCanvas');

    if (c) {
      c.remove();
    }

    unlock();
  }, 4000);
})();
