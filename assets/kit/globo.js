// Globo da rota: o navio sai do Brasil e para em cinco portos da Europa.
// A rolagem da página move o navio; cada porto acende a parada correspondente.
(function () {
  var box = document.querySelector(".globo-box");
  var canvas = document.getElementById("globo");
  if (!box || !canvas || !window.d3 || !window.topojson) return;
  var ctx = canvas.getContext("2d");
  var paradas = Array.prototype.slice.call(document.querySelectorAll(".viagem .parada"));
  var tag = box.querySelector(".porto-tag");

  // Pernas da viagem, em [longitude, latitude]. Os pontos do meio só desviam da terra.
  var PERNAS = [
    [[-46.3, -24.0], [-33, -8], [-19, 27], [-7.2, 35.8], [-3, 36.3], [0.3, 38], [2.2, 41.3]],
    [[2.2, 41.3], [4.2, 42.3], [5.3, 43.2]],
    [[5.3, 43.2], [7.6, 43.1], [8.9, 44.3]],
    [[8.9, 44.3], [9.8, 43.2], [11.7, 42.0]],
    [[11.7, 42.0], [13.5, 39.5], [15.65, 38.2], [18, 36.5], [22.5, 36.0], [25.4, 36.4]]
  ];
  var PORTOS = [
    { nome: "Barcelona", c: [2.2, 41.3] },
    { nome: "Marselha", c: [5.3, 43.2] },
    { nome: "Gênova", c: [8.9, 44.3] },
    { nome: "Roma", c: [11.7, 42.0] },
    { nome: "Santorini", c: [25.4, 36.4] }
  ];
  var CASA = [-46.3, -24.0];

  // Comprimentos acumulados de cada perna, para andar por ela com velocidade constante.
  var medidas = PERNAS.map(function (p) {
    var ac = [0];
    for (var i = 1; i < p.length; i++) ac.push(ac[i - 1] + d3.geoDistance(p[i - 1], p[i]));
    return ac;
  });
  function pontoNaPerna(k, f) {
    var p = PERNAS[k], ac = medidas[k], alvo = f * ac[ac.length - 1];
    for (var i = 1; i < p.length; i++) {
      if (alvo <= ac[i] || i === p.length - 1) {
        var seg = ac[i] - ac[i - 1];
        return d3.geoInterpolate(p[i - 1], p[i])(seg ? Math.min(1, (alvo - ac[i - 1]) / seg) : 0);
      }
    }
    return p[p.length - 1];
  }
  function suave(x) { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }
  // t vai de 0 (Brasil) a 5 (último porto). O navio fica um tempo parado em cada porto.
  function posicao(t) {
    t = Math.min(5, Math.max(0, t));
    var k = Math.min(4, Math.floor(t)), f = t - k;
    if (t >= 5) { k = 4; f = 1; }
    return pontoNaPerna(k, suave((f - 0.12) / 0.76));
  }
  function percorrido(t) {
    var pts = [], k = Math.min(4, Math.floor(Math.min(5, t)));
    for (var i = 0; i < k; i++) pts = pts.concat(PERNAS[i]);
    var f = suave(((Math.min(5, t) - k) - 0.12) / 0.76), passos = 24;
    for (var j = 0; j <= passos; j++) pts.push(pontoNaPerna(k, f * j / passos));
    return pts;
  }

  var terra = null, W = 0, H = 0, dpr = 1;
  var proj = d3.geoOrthographic().clipAngle(90).precision(0.4);
  var caminho = d3.geoPath(proj, ctx);
  var grade = d3.geoGraticule10();
  var rotaToda = { type: "MultiLineString", coordinates: PERNAS };

  function medir() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = box.clientWidth; H = box.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
  }

  var tAtual = 0, tAlvo = 0, quadro = null, portoAtivo = -2;

  function desenhar() {
    var t = tAtual, c = posicao(t);
    var zoom = 1 + 4.4 * suave(t / 0.9);
    var R = (Math.min(W, H) / 2 - 10) * zoom;
    proj.scale(R).translate([W / 2, H / 2]).rotate([-c[0], -c[1] * (0.55 + 0.45 * suave(t))]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Recorte redondo, para o globo ampliado não vazar da moldura
    var r0 = Math.min(W, H) / 2 - 6;
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, r0, 0, 2 * Math.PI); ctx.clip();
    var g = ctx.createRadialGradient(W / 2 - r0 * 0.3, H / 2 - r0 * 0.35, r0 * 0.1, W / 2, H / 2, r0 * 1.1);
    g.addColorStop(0, "#27508a"); g.addColorStop(1, "#0b1a30");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.beginPath(); caminho(grade); ctx.strokeStyle = "rgba(255,255,255,.07)"; ctx.lineWidth = 1; ctx.stroke();
    if (terra) {
      ctx.beginPath(); caminho(terra);
      ctx.fillStyle = "#3d638f"; ctx.fill();
      ctx.strokeStyle = "rgba(255,222,89,.45)"; ctx.lineWidth = 1; ctx.stroke();
    }
    // Rota inteira (tracejada) e trecho já navegado (dourado)
    ctx.beginPath(); caminho(rotaToda);
    ctx.setLineDash([5, 6]); ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); caminho({ type: "LineString", coordinates: percorrido(t) });
    ctx.strokeStyle = "#ffde59"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.stroke();

    // Portos
    var centro = [c[0], c[1]];
    ctx.font = "800 13px Raleway, system-ui, sans-serif"; ctx.textBaseline = "middle";
    function marca(coord, nome, feito, lado) {
      if (d3.geoDistance(coord, proj.invert([W / 2, H / 2]) || centro) > 1.45) return;
      var p = proj(coord); if (!p) return;
      ctx.beginPath(); ctx.arc(p[0], p[1], feito ? 7 : 5, 0, 2 * Math.PI);
      ctx.fillStyle = feito ? "#ffde59" : "#fff"; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = "#0f1f36"; ctx.stroke();
      if (zoom < 3 && nome !== "Sua casa") return;
      var w = ctx.measureText(nome).width, x = lado < 0 ? p[0] - 14 - w : p[0] + 14;
      ctx.fillStyle = "rgba(15,31,54,.82)";
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 7, p[1] - 12, w + 14, 24, 12) : ctx.rect(x - 7, p[1] - 12, w + 14, 24); ctx.fill();
      ctx.fillStyle = feito ? "#ffde59" : "#fff"; ctx.fillText(nome, x, p[1]);
    }
    if (t < 1.2) marca(CASA, "Sua casa", true, 1);
    PORTOS.forEach(function (po, i) { marca(po.c, po.nome, t >= i + 0.86, i % 2 ? 1 : -1); });

    // Navio, apontado para onde vai
    var a = proj(c), b = proj(posicao(Math.min(5, t + 0.02)));
    if (a) {
      var ang = b && (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) > 0.05) ? Math.atan2(b[1] - a[1], b[0] - a[0]) : -Math.PI / 4;
      desenhar.ang = desenhar.ang == null ? ang : ang;
      ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(ang + Math.PI / 2);
      ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.bezierCurveTo(10, -8, 9, 8, 7, 15); ctx.lineTo(-7, 15); ctx.bezierCurveTo(-9, 8, -10, -8, 0, -17); ctx.closePath();
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = "#e8ab00"; ctx.fillRect(-4, -5, 8, 13);
      ctx.restore();
    }
    ctx.restore();
    // Borda do globo
    ctx.beginPath(); ctx.arc(W / 2, H / 2, r0, 0, 2 * Math.PI);
    ctx.strokeStyle = "rgba(255,222,89,.55)"; ctx.lineWidth = 2; ctx.stroke();

    // Etiqueta e parada ativa
    var ativo = t < 0.86 ? -1 : Math.min(4, Math.round(t - 1 + 0.14));
    if (ativo !== portoAtivo) {
      portoAtivo = ativo;
      paradas.forEach(function (el, i) { el.classList.toggle("ativa", i === ativo); el.classList.toggle("feito", i <= ativo); });
      if (tag) tag.innerHTML = ativo < 0 ? "<small>Partida</small><strong>Saindo de casa</strong>" : "<small>Parada " + (ativo + 1) + " de 5</small><strong>" + PORTOS[ativo].nome + "</strong>";
    }
  }

  function alvoPelaRolagem() {
    var linha = window.innerHeight * 0.55;
    if (window.innerWidth < 880) { var fundo = 68 + box.offsetHeight; linha = fundo + (window.innerHeight - fundo) * 0.45; }
    var centros = paradas.map(function (el) { var r = el.getBoundingClientRect(); return r.top + r.height / 2; });
    var sec = box.closest("section").getBoundingClientRect();
    var inicio = Math.min(sec.top + 80, centros[0] - 220);
    if (linha <= inicio) return 0;
    if (linha <= centros[0]) return (linha - inicio) / (centros[0] - inicio);
    for (var i = 1; i < centros.length; i++) {
      if (linha <= centros[i]) return i + (linha - centros[i - 1]) / (centros[i] - centros[i - 1]);
    }
    return 5;
  }
  function passo() {
    quadro = null;
    var d = tAlvo - tAtual;
    tAtual = Math.abs(d) < 0.002 ? tAlvo : tAtual + d * 0.14;
    desenhar();
    if (tAtual !== tAlvo) quadro = requestAnimationFrame(passo);
  }
  function atualizar() { tAlvo = alvoPelaRolagem(); if (!quadro) quadro = requestAnimationFrame(passo); }

  medir(); atualizar();
  window.addEventListener("scroll", atualizar, { passive: true });
  window.addEventListener("resize", function () { medir(); atualizar(); desenhar(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(desenhar);
  fetch("assets/kit/land-110m.json").then(function (r) { return r.json(); }).then(function (m) {
    terra = topojson.feature(m, m.objects.land); desenhar();
  }).catch(function () {});
  box.classList.add("pronto");
})();
