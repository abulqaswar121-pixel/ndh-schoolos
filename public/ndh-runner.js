/* NDH Runner — tiny offline game. The NDH logo jumps over blocks on tap. High score stays on this device. */
(function () {
  var KEY = "ndh-runner-best";
  function best() { try { return Number(localStorage.getItem(KEY)) || 0; } catch (e) { return 0; } }
  function saveBest(v) { try { localStorage.setItem(KEY, String(v)); } catch (e) {} }
  window.NDHRunner = function (canvas, logoSrc) {
    var ctx = canvas.getContext("2d"), W = 600, H = 200, ground = 170;
    canvas.width = W; canvas.height = H;
    var logo = new Image(); logo.src = logoSrc || "/images/ndh-logo-gateway-cropped.png";
    var p, blocks, speed, score, hi = best(), state = "ready", timer = 0, raf = 0, last = 0;
    function reset() { p = { y: ground - 34, vy: 0, s: 34 }; blocks = []; speed = 5; score = 0; timer = 60; }
    function jump() {
      if (state !== "run") { reset(); state = "run"; return; }
      if (p.y >= ground - p.s - 0.5) p.vy = -11.5;
    }
    function step() {
      p.vy += 0.6; p.y = Math.min(ground - p.s, p.y + p.vy);
      if (--timer <= 0) { var h = 18 + Math.random() * 26; blocks.push({ x: W, w: 14 + Math.random() * 16, h: h }); timer = 55 + Math.random() * 60 - Math.min(speed * 3, 30); }
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i]; b.x -= speed;
        if (b.x < 30 + p.s - 6 && b.x + b.w > 36 && p.y + p.s > ground - b.h + 4) { state = "over"; if (score > hi) { hi = score; saveBest(hi); } }
      }
      blocks = blocks.filter(function (b) { return b.x + b.w > 0; });
      score++; speed = 5 + score / 600;
    }
    function draw() {
      ctx.fillStyle = "#0A1A30"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#38bdf8"; ctx.fillRect(0, ground, W, 2);
      ctx.fillStyle = "#e2e8f0";
      for (var i = 0; i < blocks.length; i++) ctx.fillRect(blocks[i].x, ground - blocks[i].h, blocks[i].w, blocks[i].h);
      if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, 30, p.y, p.s, p.s); else { ctx.fillStyle = "#22d3ee"; ctx.fillRect(30, p.y, p.s, p.s); }
      ctx.font = "bold 14px monospace"; ctx.textAlign = "right"; ctx.fillStyle = "#94a3b8";
      ctx.fillText("BEST " + String(Math.floor(hi / 10)).padStart(5, "0") + "   " + String(Math.floor(score / 10)).padStart(5, "0"), W - 12, 24);
      ctx.textAlign = "center"; ctx.fillStyle = "#e2e8f0";
      if (state === "ready") ctx.fillText("Tap to play", W / 2, 90);
      if (state === "over") ctx.fillText("Game over • Tap to try again", W / 2, 90);
    }
    function loop(t) { raf = requestAnimationFrame(loop); if (t - last < 15) return; last = t; if (state === "run") step(); draw(); }
    function onKey(e) { if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); jump(); } }
    function onTap(e) { e.preventDefault(); jump(); }
    canvas.addEventListener("pointerdown", onTap); window.addEventListener("keydown", onKey);
    reset(); raf = requestAnimationFrame(loop);
    return function stop() { cancelAnimationFrame(raf); canvas.removeEventListener("pointerdown", onTap); window.removeEventListener("keydown", onKey); };
  };
})();
