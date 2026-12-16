/* NORTH_OFFSETS_BEGIN */ var NORTH_OFFSETS = {
  "panorama_08B5401A_06FE_89CE_418C_5C4740BDFCC2": 259.4,
  "panorama_0A39F0B6_06FE_8AC6_4191_4E4676C359BC": 144.6,
  "panorama_0A44122F_06FE_89C5_4194_0FB2D6908A7D": 266.7,
  "panorama_0A443868_06FE_9A4A_4185_3F2F27BEED19": 280.2,
  "panorama_0A446371_06FE_8E5A_4170_3A3D05163E70": 262.1,
  "panorama_0A449C12_06FE_79DE_4175_F1E10DAA3ED9": 348.3,
  "panorama_0A44C97F_06FE_BA46_4175_1BFEB80708DD": 96.5,
  "panorama_0A44DAD1_06FE_9E5A_4184_CECF73FCC4E1": 173.4,
  "panorama_0A478695_06FD_96DA_4181_DBD10A5DFC6D": 335.6,
  "panorama_0A478D38_06FD_9BCB_4193_EBC677E9DCDA": 53.7,
  "panorama_0A479479_06FD_8A4A_418E_AFFFAC3E868E": 284.7,
  "panorama_0A479E40_06FD_B9BB_4171_E8B1F3EA52C8": 64.3,
  "panorama_0A47A5BF_06FD_8AC6_4197_5B83C4E73BBF": 2.7,
  "panorama_0A9F5D00_06FE_7BBB_4198_E259650C7B68": 0.3,
  "panorama_0BD62437_0705_89C6_4191_F29104B86E42": 299.8,
  "panorama_0BD65C1B_0705_B9CE_4192_C0AD5B742703": 256.4
}; /* NORTH_OFFSETS_END */
/* Compass overlay for the 3DVista tour. Heading = (yaw + NORTH_OFFSETS[panoId]) mod 360.
   Runtime: rp = tour.player.getById('rootPlayer'); v = rp.getMainViewer();
   media id = rp.getActiveMediaWithViewer(v).get('id'); yaw = rp.getActivePlayerWithViewer(v).get('yaw')
   (yaw grows when the view pans right; verified empirically). null offset = north unknown: hidden. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var css =
    '#tdv-compass{position:fixed;z-index:10;pointer-events:none;' +
    'top:calc(16px + env(safe-area-inset-top));right:calc(16px + env(safe-area-inset-right));' +
    'width:76px;height:76px;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.35);}' +
    '#tdv-compass.tdv-compass-hidden{display:none;}' +
    '#tdv-compass svg{display:block;width:100%;height:100%;overflow:visible;}' +
    '#tdv-compass text{font-family:"Montserrat SemiBold",Arial,Helvetica,sans-serif;font-weight:bold;font-size:21px;paint-order:stroke;stroke:rgba(0,0,0,.6);stroke-width:2.5px;}' +
    '@media (max-width:640px),(max-height:500px){#tdv-compass{width:60px;height:60px;' +
    'top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));}}';

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  var root, card, letters = [], lastKey = null, prevHeading = null, cumulative = 0;

  function build() {
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    root = document.createElement('div');
    root.id = 'tdv-compass';
    root.className = 'tdv-compass-hidden';
    root.setAttribute('aria-hidden', 'true');
    var svg = el('svg', { viewBox: '0 0 100 100' }, root);
    el('circle', { cx: 50, cy: 50, r: 49, fill: 'rgba(20,22,20,0.65)' }, svg);
    card = el('g', { id: 'tdv-compass-card' }, svg);
    el('circle', { cx: 50, cy: 50, r: 42, fill: 'none', stroke: 'rgba(255,255,255,0.85)',
      'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' }, card);
    for (var i = 0; i < 8; i++) {
      var len = i % 2 ? 4 : 7;
      el('line', { x1: 50, y1: 8, x2: 50, y2: 8 + len, stroke: 'rgba(255,255,255,0.85)',
        'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', transform: 'rotate(' + i * 45 + ' 50 50)' }, card);
    }
    [['N', 0, '#FFCC00'], ['E', 90, '#FFFFFF'], ['S', 180, '#FFFFFF'], ['W', 270, '#FFFFFF']].forEach(function (d) {
      var a = d[1] * Math.PI / 180, x = 50 + 27 * Math.sin(a), y = 50 - 27 * Math.cos(a);
      var t = el('text', { x: x, y: y, fill: d[2], 'text-anchor': 'middle', 'dominant-baseline': 'central' }, card);
      t.textContent = d[0];
      letters.push({ node: t, x: x, y: y });
    });
    /* fixed facing marker */
    el('path', { d: 'M43.5 1.5 L56.5 1.5 L50 11 Z', fill: '#FFCC00' }, svg);
    document.body.appendChild(root);
  }

  function hide() {
    if (lastKey !== 'hidden') { root.className = 'tdv-compass-hidden'; lastKey = 'hidden'; prevHeading = null; }
  }

  function read() {
    var t = window.tour;
    if (!t || !t.player) return null;
    var pc = document.getElementById('preloadContainer');
    if (pc && (pc.style.display !== 'none' && getComputedStyle(pc).visibility !== 'hidden')) return null;
    var rp = t.player.getById('rootPlayer');
    var v = rp && rp.getMainViewer();
    var m = v && rp.getActiveMediaWithViewer(v);
    if (!m || m.get('class') !== 'Panorama') return null;
    var p = rp.getActivePlayerWithViewer(v);
    var yaw = p && p.get('yaw');
    if (typeof yaw !== 'number' || !isFinite(yaw)) return null;
    return { id: m.get('id'), yaw: yaw };
  }

  function frame() {
    var s = null;
    try { s = read(); } catch (e) { s = null; }
    var off = s && NORTH_OFFSETS.hasOwnProperty(s.id) ? NORTH_OFFSETS[s.id] : null;
    if (!s || typeof off !== 'number') { hide(); }
    else {
      var heading = (((s.yaw + off) % 360) + 360) % 360;
      var key = s.id + '|' + heading.toFixed(1);
      if (key !== lastKey) {
        if (prevHeading === null) cumulative = heading;
        else cumulative += ((((heading - prevHeading) % 360) + 540) % 360) - 180;
        prevHeading = heading;
        var a = cumulative.toFixed(2);
        card.setAttribute('transform', 'rotate(' + (-a) + ' 50 50)');
        for (var i = 0; i < letters.length; i++)
          letters[i].node.setAttribute('transform', 'rotate(' + a + ' ' + letters[i].x.toFixed(2) + ' ' + letters[i].y.toFixed(2) + ')');
        root.setAttribute('data-heading', heading.toFixed(1));
        root.setAttribute('data-pano', s.id);
        if (lastKey === 'hidden' || lastKey === null) root.className = '';
        lastKey = key;
      }
    }
    requestAnimationFrame(frame);
  }

  function start() { build(); requestAnimationFrame(frame); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
