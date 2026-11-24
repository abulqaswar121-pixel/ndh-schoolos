/* SchoolOS offline game: 45-second times table challenge. Best score saved on this device. */
window.NDHTimes = function (root) {
  var KEY = "ndh-times-best", best = +(localStorage.getItem(KEY) || 0), score = 0, left = 45, timer = null, q = null;
  var css = "font-family:system-ui,sans-serif;color:#0A1A30;text-align:center";
  root.innerHTML = '<div style="' + css + '"><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:600"><span data-s>Score 0</span><span data-t>45s</span><span data-b>Best ' + best + '</span></div>' +
    '<div data-q style="font-size:42px;font-weight:800;margin:18px 0">Times Table Challenge</div><div data-o style="display:grid;grid-template-columns:1fr 1fr;gap:10px"></div>' +
    '<button data-go style="margin-top:14px;border:0;border-radius:999px;background:#0A1A30;color:#fff;padding:10px 22px;font-weight:700;font-size:15px">Start</button></div>';
  var $ = function (s) { return root.querySelector("[data-" + s + "]"); };
  function next() {
    var a = 2 + Math.floor(Math.random() * 11), b = 2 + Math.floor(Math.random() * 11), ans = a * b, opts = [ans];
    while (opts.length < 4) { var w = ans + (Math.floor(Math.random() * 7) - 3) * (Math.random() < .5 ? 1 : a); if (w > 0 && opts.indexOf(w) < 0) opts.push(w); }
    opts.sort(function () { return Math.random() - .5; });
    q = ans; $("q").textContent = a + " × " + b + " = ?";
    $("o").innerHTML = opts.map(function (o) { return '<button data-v="' + o + '" style="border:2px solid #0A1A30;border-radius:14px;background:#fff;padding:14px;font-size:22px;font-weight:700;color:#0A1A30">' + o + "</button>"; }).join("");
  }
  function end() {
    clearInterval(timer); timer = null; $("o").innerHTML = "";
    if (score > best) { best = score; localStorage.setItem(KEY, best); }
    $("q").textContent = "Time up! " + score + " correct"; $("b").textContent = "Best " + best; $("go").style.display = ""; $("go").textContent = "Play again";
  }
  function start() {
    score = 0; left = 45; $("s").textContent = "Score 0"; $("t").textContent = "45s"; $("go").style.display = "none"; next();
    timer = setInterval(function () { left--; $("t").textContent = left + "s"; if (left <= 0) end(); }, 1000);
  }
  $("go").onclick = start;
  $("o").onclick = function (e) {
    var v = e.target.getAttribute && e.target.getAttribute("data-v"); if (!v || !timer) return;
    if (+v === q) { score++; $("s").textContent = "Score " + score; next(); }
    else { e.target.style.background = "#fecaca"; left = Math.max(0, left - 2); }
  };
  return function () { clearInterval(timer); };
};
