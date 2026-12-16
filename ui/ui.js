/* Floor plan, map buttons and responsive layout for the 3DVista tour.
   Loaded after compass/compass.js. Works by polling component state (every 200 ms), so the
   button labels always follow the real visibility, whatever changed it.
   Sections:  SHARED helpers  |  DESKTOP skin (script_general.js)  |  PHONE skin (script_mobile.js)  */
(function () {
  'use strict';

  /* ---------------- SHARED ---------------- */
  var NARROW_W = 640, SHORT_H = 500;           /* same breakpoints as the compass CSS */
  function isNarrowOrShort() { return innerWidth <= NARROW_W || innerHeight <= SHORT_H; }
  function compassBox() {                       /* must match compass.js sizes */
    var small = isNarrowOrShort();
    return { size: small ? 60 : 76, margin: small ? 12 : 16 };
  }
  function comp(id) { try { return window.tour.player.getById(id); } catch (e) { return null; } }
  function domOf(c) {                           /* DOM element of a player component */
    if (!c) return null;
    for (var k in c) { try { if (c[k] instanceof HTMLElement) return c[k]; } catch (e) {} }
    return null;
  }
  function setIf(c, key, val) { if (c && c.get(key) !== val) c.set(key, val); }
  function activeMediaId() {
    try { var rp = tour.player.getById('rootPlayer'), v = rp.getMainViewer(); return rp.getActiveMediaWithViewer(v).get('id'); }
    catch (e) { return null; }
  }

  /* ---------------- DESKTOP skin ---------------- */
  var D = {
    panel: 'Container_D1E6E1F2_BAF0_FDD5_1BA7_6814A12E9279',
    mapViewer: 'MapViewer',
    gatImage: 'Image_87D21F85_C0BD_3438_FE41_A151153FCC58',
    mapBtn: 'Button_4FFD389A_AC84_FA39_ACE3_DEDB82191433',
    gatBtn: 'Button_00A707B7_413F_C40B_CC15_5DDDE6FD11D7',
    list: 'Container_6FD86230_E00F_DDAD_09AC_CF1981E7B949',
    thumbs: 'Container_1BE88F0E_082F_EDB2_419B_9D245BFA54AA',
    thumbList: 'ThumbnailList_1BB670AC_082E_D4F6_419D_B742D9174C86',
    gatBar: 'Container_60F0F5B6_119E_88EE_18E1_B4B17B8DE367',
    showGat: 'Button_A9660E8A_86FE_3C8C_5C5C_DCDF918A102E',
    hideGat: 'Button_6622BE08_8E45_D41E_175E_CACB018C2771'
  };
  var PW = 300, PH = 370, BTN_H = 40, GAP = 8, MAP_W = 124, GAT_W = 184;
  var TEXT = { hideMap: 'Hide map', showMap: 'Show map', showGat: 'Show gat on map', hideGat: 'Hide gat on map',
               locations: 'Locations', closeLocations: 'Close locations' };

  var locBtn = null, listOpen = false, lastMedia = null, wasNarrow = null;

  function css() {
    var st = document.createElement('style');
    st.textContent =
      '#tdv-locations-btn{position:fixed;z-index:10;display:none;height:40px;padding:0 18px;border:0;border-radius:8px;' +
      'background:rgba(28,32,28,.88);color:#F4F0E6;font:bold 16px Montserrat,Arial,Helvetica,sans-serif;cursor:pointer;' +
      'top:calc(12px + env(safe-area-inset-top));left:calc(12px + env(safe-area-inset-left));}' +
      '#tdv-locations-btn:focus-visible{outline:2px solid #FFCC00;outline-offset:2px;}';
    document.head.appendChild(st);
    locBtn = document.createElement('button');
    locBtn.id = 'tdv-locations-btn';
    locBtn.type = 'button';
    locBtn.textContent = TEXT.locations;
    locBtn.addEventListener('click', function () { listOpen = !listOpen; tick(true); });
    document.body.appendChild(locBtn);
  }

  /* Pure layout maths, also used by the tests: returns where everything goes for a window size. */
  function layout(W, H) {
    var cb = compassBox(), m = cb.margin, top = m + cb.size + GAP;   /* nothing on the right above `top` */
    var narrow = W < 640;                                            /* list would cover the plan */
    var edge = narrow ? 12 : 20;
    var L = { narrow: narrow, edge: edge, scale: 1, beside: false };
    /* plan panel: full size if it fits under the compass with the buttons above it */
    if (H - edge - PH - GAP - BTN_H >= top) { L.scale = 1; L.beside = false; }
    else {                          /* short window: buttons go to the left of the plan, plan shrinks to fit */
      L.beside = true;
      L.scale = Math.min(1, (H - edge - top) / PH, (W - edge - 12 - GAT_W - GAP - (narrow ? 0 : 252)) / PW);
    }
    L.pw = Math.round(PW * L.scale); L.ph = Math.round(PH * L.scale);
    if (!L.beside) {
      L.map = { right: edge, bottom: edge + L.ph + GAP };
      L.gat = { right: edge + MAP_W + GAP, bottom: edge + L.ph + GAP };
    } else {
      L.map = { right: edge + L.pw + GAP, bottom: edge };
      L.gat = { right: edge + L.pw + GAP, bottom: edge + BTN_H + GAP };
    }
    return L;
  }

  function applyLayout(L, gatBarVisible) {
    var panel = comp(D.panel), mv = comp(D.mapViewer), img = comp(D.gatImage);
    var mapBtn = comp(D.mapBtn), gatBtn = comp(D.gatBtn), list = comp(D.list), thumbs = comp(D.thumbs);
    setIf(panel, 'right', L.edge); setIf(panel, 'bottom', L.edge);
    setIf(panel, 'width', L.pw); setIf(panel, 'height', L.ph);
    [mv, img].forEach(function (c) {           /* same content, scaled to the panel */
      setIf(c, 'left', Math.round(10 * L.scale)); setIf(c, 'top', Math.round(10 * L.scale));
      setIf(c, 'width', Math.round(280 * L.scale)); setIf(c, 'height', Math.round(350 * L.scale));
    });
    if (mv) { setIf(mv, 'maxWidth', Math.round(280 * L.scale)); setIf(mv, 'maxHeight', Math.round(350 * L.scale)); }
    [[mapBtn, MAP_W], [gatBtn, GAT_W]].forEach(function (a) { var b = a[0]; if (!b) return;   /* readable buttons, 8 px corners like the rest */
      setIf(b, 'width', a[1]); setIf(b, 'height', BTN_H); setIf(b, 'fontSize', '16px'); setIf(b, 'borderRadius', 8);
      setIf(b, 'backgroundOpacity', 0.88); setIf(b, 'fontColor', '#F4F0E6');
      setIf(b, 'paddingLeft', 0); setIf(b, 'paddingRight', 0); });
    setIf(mapBtn, 'right', L.map.right); setIf(mapBtn, 'bottom', L.map.bottom);
    setIf(gatBtn, 'right', L.gat.right); setIf(gatBtn, 'bottom', L.gat.bottom);

    var cb = compassBox();
    /* round thumbnail: keep it left of the compass (or under it when narrow) */
    var tl = comp(D.thumbList);
    setIf(thumbs, 'visible', !L.narrow && innerHeight >= 700);   /* no room for the whole thumbnail: hide (list gives the same access) */
    if (L.narrow) {
      setIf(thumbs, 'right', 0); setIf(thumbs, 'width', 100); setIf(thumbs, 'paddingLeft', 0);
      setIf(thumbs, 'top', cb.margin + cb.size + 50); setIf(thumbs, 'height', 100);
      setIf(tl, 'width', 100);
    } else {                                    /* whole thumbnail column ends left of the compass */
      setIf(thumbs, 'right', cb.size + cb.margin + 8); setIf(thumbs, 'width', '25%'); setIf(thumbs, 'paddingLeft', 44);
      setIf(thumbs, 'top', '0.07%'); setIf(thumbs, 'height', '18.706%');
      setIf(tl, 'width', Math.max(100, Math.min(300, Math.round(innerWidth * 0.25) - 44)));
    }

    /* Show Gat / Hide Gat: same readable size as the map buttons; below the Locations button when narrow */
    [comp(D.showGat), comp(D.hideGat)].forEach(function (b) { setIf(b, 'fontSize', 16); setIf(b, 'height', BTN_H); });
    var gatBar = comp(D.gatBar);
    setIf(gatBar, 'height', BTN_H + 4);
    setIf(gatBar, 'top', L.narrow ? 12 + BTN_H + GAP : 16);

    /* location list */
    if (L.narrow) {
      locBtn.style.display = 'block';
      var listTop = 12 + BTN_H + GAP + (gatBarVisible ? BTN_H + 4 + GAP : 0);
      setIf(list, 'top', listTop);
      setIf(list, 'bottom', L.map.bottom + BTN_H + GAP);
      setIf(list, 'visible', listOpen);
      locBtn.textContent = listOpen ? TEXT.closeLocations : TEXT.locations;
      locBtn.setAttribute('aria-expanded', String(listOpen));
    } else {
      locBtn.style.display = 'none';
      setIf(list, 'top', 20); setIf(list, 'bottom', 20);
      setIf(list, 'visible', true);
    }
  }

  function tick(force) {
    var panel = comp(D.panel), mapBtn = comp(D.mapBtn), gatBtn = comp(D.gatBtn), img = comp(D.gatImage);
    if (!panel || !mapBtn) return;
    var shown = !!panel.get('visible');
    setIf(mapBtn, 'label', shown ? TEXT.hideMap : TEXT.showMap);
    setIf(gatBtn, 'visible', shown);            /* gat button acts on the plan only */
    setIf(gatBtn, 'label', img && img.get('visible') ? TEXT.hideGat : TEXT.showGat);
    var L = layout(innerWidth, innerHeight);
    var media = activeMediaId();
    if (media !== lastMedia) { if (lastMedia !== null && L.narrow) listOpen = false; lastMedia = media; }
    if (L.narrow !== wasNarrow) { listOpen = false; wasNarrow = L.narrow; }
    var gb = comp(D.gatBar);
    applyLayout(L, !!(gb && gb.get('visible')));
  }

  /* The plan is north-up, but its view cone was drawn from the raw camera angle. Give every location
     its true-north angle (same table as the compass) so the cone and the compass agree. */
  function alignViewCones() {
    if (typeof NORTH_OFFSETS === 'undefined') return;
    window.tour.player.getByClassName('Panorama').forEach(function (m) {
      var off = NORTH_OFFSETS[m.get('id')];
      if (typeof off === 'number') (m.get('mapLocations') || []).forEach(function (l) { l.set('angle', off); });
    });
  }

  function startDesktop() {
    alignViewCones();
    css();
    tick(true);
    setInterval(tick, 200);
    requestAnimationFrame(function f(t) { tick(); if (t < 4000) requestAnimationFrame(f); });  /* first seconds: every frame, no flash of old labels */
    addEventListener('resize', function () { tick(true); });
  }

  /* ---------------- PHONE skin (script_mobile.js, ids end in _mobile) ----------------
     The phone skin has no floor plan, so it is drawn here in HTML from the exported images. */
  var P = { list: 'Container_6FD86230_E00F_DDAD_09AC_CF1981E7B949_mobile', listBtn: 'Button_72C012AA_AFA9_6766_A123_461496FB448E_mobile',
    thumbs: 'Container_1BE88F0E_082F_EDB2_419B_9D245BFA54AA_mobile', gatBar: 'Container_60F0F5B6_119E_88EE_18E1_B4B17B8DE367_mobile',
    showGat: 'Button_A9660E8A_86FE_3C8C_5C5C_DCDF918A102E_mobile', hideGat: 'Button_6622BE08_8E45_D41E_175E_CACB018C2771_mobile' };
  /* panorama id, list button that opens it, % position on the plan = the desktop map overlay centres (script_general.js, map 1600 x 2000) */
  var SPOTS = [
    ['0A443868_06FE_9A4A_4185_3F2F27BEED19', 'EBB270B2_CB92_8663_D3AD_BE6099B89194', 36.87, 49.59],
    ['0A39F0B6_06FE_8AC6_4191_4E4676C359BC', '483232A9_2889_F56E_D9F9_01A4D58C4449', 38.42, 24.46],
    ['0A44C97F_06FE_BA46_4175_1BFEB80708DD', '3C821F76_093F_3C57_EA1F_E63D317623AB', 49.4, 17.87],
    ['0A44122F_06FE_89C5_4194_0FB2D6908A7D', 'B702D908_3DA9_C6B6_05F9_7C22B95F0906', 74.96, 22.75],
    ['0A44DAD1_06FE_9E5A_4184_CECF73FCC4E1', 'C5BD76B2_05AD_7883_D7E9_51584D9B2423', 80.05, 41.59],
    ['0A446371_06FE_8E5A_4170_3A3D05163E70', '6283C383_702E_F495_EF97_CAADBCA26528', 83.04, 55.91],
    ['0A449C12_06FE_79DE_4175_F1E10DAA3ED9', '8C65D303_E8DA_BFCD_5E79_680960B40113', 57.3, 61.08],
    ['0A479479_06FD_8A4A_418E_AFFFAC3E868E', '50632BB4_4A4F_5E9F_4A6E_ABF99C15CBE9', 41.5, 73.61],
    ['0A478D38_06FD_9BCB_4193_EBC677E9DCDA', 'AED1AA40_B37C_3386_990E_36A704B42B88', 11.2, 72.8],
    ['0A47A5BF_06FD_8AC6_4197_5B83C4E73BBF', '4376075F_463C_56BA_F42B_44764B62E500', 26.87, 55.66],
    ['0A479E40_06FD_B9BB_4171_E8B1F3EA52C8', '4303C850_31B1_E37E_CDDD_A9CA8EEBEA22', 25.66, 41.51],
    ['0A478695_06FD_96DA_4181_DBD10A5DFC6D', 'B41E8378_1557_0276_0597_9E6D100183CA', 19.41, 31.82],
    ['0BD65C1B_0705_B9CE_4192_C0AD5B742703', 'D181E608_5A79_9986_540F_160003086F29', 64.14, 32.38],
    ['0BD62437_0705_89C6_4191_F29104B86E42', '631EA01A_4711_EF37_4956_2E0121600932', 70.86, 58.56],
    ['0A9F5D00_06FE_7BBB_4198_E259650C7B68', '989170F4_EC14_6C3F_BE27_990AB87B338C', 17.74, 43.39],
    ['08B5401A_06FE_89CE_418C_5C4740BDFCC2', 'F5B60302_CCD0_6554_84EB_93ADBE6D0735', 45.36, 49.58]];
  var ph = {};
  function phoneCss() {
    var st = document.createElement('style');
    st.textContent =
      '#tdv-pmap{position:fixed;z-index:9;box-sizing:border-box;padding:6px;border-radius:10px;background:rgba(28,32,28,.72);}' +
      '#tdv-pmap .box{position:relative;width:100%;height:100%;}' +
      '#tdv-pmap img{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;user-select:none;}' +
      '#tdv-pmap .spot{position:absolute;width:28px;height:28px;margin:-14px 0 0 -14px;padding:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;}' +
      '#tdv-pmap .spot i{position:absolute;left:50%;top:50%;margin:-5px 0 0 -5px;width:10px;height:10px;border-radius:50%;background:#F28A1E;box-shadow:0 0 0 2px #fff,0 1px 3px rgba(0,0,0,.6);}' +
      '#tdv-pmap .spot.on i{background:#FFCC00;}' +
      '#tdv-pmap .cone{position:absolute;width:0;height:0;pointer-events:none;}' +
      '#tdv-pmap .cone svg{position:absolute;left:-30px;top:-30px;width:60px;height:60px;overflow:visible;}' +
      '.tdv-pbtn{position:fixed;z-index:10;box-sizing:border-box;height:40px;padding:0 12px;border:0;border-radius:8px;' +
      'background:rgba(28,32,28,.88);color:#F4F0E6;font:bold 14px Montserrat,Arial,Helvetica,sans-serif;white-space:nowrap;cursor:pointer;}' +
      '.tdv-pbtn:focus-visible{outline:2px solid #FFCC00;outline-offset:2px;}' +
      '#tdv-safe{position:fixed;visibility:hidden;pointer-events:none;top:env(safe-area-inset-top);right:env(safe-area-inset-right);' +
      'bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);}';
    document.head.appendChild(st);
    var safe = document.createElement('div'); safe.id = 'tdv-safe'; document.body.appendChild(safe); ph.safe = safe;
    var pan = document.createElement('div'); pan.id = 'tdv-pmap'; pan.setAttribute('role', 'region'); pan.setAttribute('aria-label', 'Floor plan');
    var box = document.createElement('div'); box.className = 'box'; pan.appendChild(box);
    var map = document.createElement('img'); map.src = 'media/map_B3F8A472_8291_73DF_4EA9_2168EC4EB2D7_en_0.webp'; map.alt = '';
    var gat = document.createElement('img'); gat.src = 'skin/Image_87D21F85_C0BD_3438_FE41_A151153FCC58_en.png'; gat.alt = ''; gat.style.display = 'none';
    box.appendChild(map); box.appendChild(gat);
    var cone = document.createElement('div'); cone.className = 'cone';
    cone.innerHTML = '<svg viewBox="-30 -30 60 60"><path d="M0 0 L-13 -26 A29 29 0 0 1 13 -26 Z" fill="rgba(255,204,0,.45)" stroke="#FFCC00" stroke-width="1"/></svg>';
    box.appendChild(cone);
    ph.spots = SPOTS.map(function (s) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'spot';
      b.style.left = s[2] + '%'; b.style.top = s[3] + '%'; b.setAttribute('data-pano', 'panorama_' + s[0]);
      var lb = comp('Button_' + s[1] + '_mobile'); b.setAttribute('aria-label', (lb && lb.get('label')) || 'Location');
      b.appendChild(document.createElement('i'));
      b.addEventListener('click', function (e) { e.stopPropagation(); var c = comp('Button_' + s[1] + '_mobile'); if (c) c.trigger('click'); });
      box.appendChild(b); return b;
    });
    function mk(id, fn) { var b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'tdv-pbtn'; b.addEventListener('click', fn); document.body.appendChild(b); return b; }
    ph.mapBtn = mk('tdv-pmap-btn', function () { ph.mapOn = !ph.mapOn; phoneTick(); });
    ph.gatBtn = mk('tdv-pgat-btn', function () { ph.gatOn = !ph.gatOn; phoneTick(); });
    document.body.appendChild(pan);
    ph.pan = pan; ph.gat = gat; ph.cone = cone; ph.mapOn = true; ph.gatOn = false;
  }
  function px(e, k) { return parseFloat(getComputedStyle(e)[k]) || 0; }
  function phoneTick() {
    var W = innerWidth, H = innerHeight, land = W > H, cb = compassBox(), sf = ph.safe;
    var si = { t: px(sf, 'top'), r: px(sf, 'right'), b: px(sf, 'bottom'), l: px(sf, 'left') };
    var m = cb.margin, top = si.t + m + cb.size + GAP, right = si.r + 12, bottom = si.b + 12, left = si.l + 12;
    var listBtn = comp(P.listBtn), list = comp(P.list), gatBar = comp(P.gatBar), thumbs = comp(P.thumbs);
    var gatBarOn = !!(gatBar && gatBar.get('visible'));
    /* Locations button, top left */
    setIf(listBtn, 'label', TEXT.locations); setIf(listBtn, 'fontSize', '14px'); setIf(listBtn, 'height', BTN_H); setIf(listBtn, 'width', 110);
    setIf(listBtn, 'left', left); setIf(listBtn, 'top', si.t + 12); setIf(listBtn, 'borderRadius', 8); setIf(listBtn, 'backgroundOpacity', 0.88);
    /* Show Gat / Hide Gat (Aerial view only): portrait under Locations, landscape beside it */
    [comp(P.showGat), comp(P.hideGat)].forEach(function (b) { setIf(b, 'fontSize', '14px'); setIf(b, 'height', BTN_H); setIf(b, 'width', 96); setIf(b, 'borderRadius', 8); setIf(b, 'backgroundOpacity', 0.88); });
    setIf(gatBar, 'height', BTN_H); setIf(gatBar, 'width', 200); setIf(gatBar, 'right', undefined);
    setIf(gatBar, 'left', land ? left + 110 + GAP : left); setIf(gatBar, 'top', land ? si.t + 12 : si.t + 12 + BTN_H + GAP);
    /* list column below them */
    setIf(list, 'left', left - 6); setIf(list, 'top', si.t + 12 + BTN_H + GAP + (gatBarOn && !land ? BTN_H + GAP : 0)); setIf(list, 'bottom', bottom - 6);
    /* plan: portrait ~48% of the width; landscape fits the height under the compass, buttons to its left */
    var pw, phh;
    if (!land) { pw = Math.round(Math.min(W * 0.48, (H - top - bottom - 2 * (BTN_H + GAP)) * 0.8)); }
    else { pw = Math.round(Math.min((H - top - bottom) * 0.8, W * 0.3)); }
    phh = Math.round(pw / 0.8);
    var ps = ph.pan.style; ps.width = pw + 'px'; ps.height = phh + 'px'; ps.right = right + 'px'; ps.bottom = bottom + 'px';
    /* tap area of each dot: at most 28 px, never reaching a neighbouring dot's centre (nearest distance in px) */
    var bw = pw - 12, bh = phh - 12;
    if (ph.sized !== bw + 'x' + bh) { ph.sized = bw + 'x' + bh;
      ph.spots.forEach(function (b, i) { var d = 28;
        SPOTS.forEach(function (o, j) { if (j !== i) d = Math.min(d, Math.hypot((o[2] - SPOTS[i][2]) * bw / 100, (o[3] - SPOTS[i][3]) * bh / 100)); });
        var sz = Math.max(10, Math.floor(d)); b.style.width = b.style.height = sz + 'px'; b.style.margin = (-sz / 2) + 'px 0 0 ' + (-sz / 2) + 'px'; }); }
    var mb = ph.mapBtn.style, gb = ph.gatBtn.style;
    mb.width = '108px'; gb.width = '160px';
    if (!land) { mb.right = gb.right = right + 'px'; mb.bottom = (bottom + phh + GAP) + 'px'; gb.bottom = (bottom + phh + 2 * GAP + BTN_H) + 'px'; }
    else { mb.right = gb.right = (right + pw + GAP) + 'px'; mb.bottom = bottom + 'px'; gb.bottom = (bottom + BTN_H + GAP) + 'px'; }
    /* list must never lie over the plan: if it would, an open list tucks the plan away until it closes */
    var listOpen = !!(list && list.get('visible')), le = domOf(list), lr = le && le.getBoundingClientRect();
    var planLeft = W - right - Math.max(pw, land ? pw + GAP + 160 : 160);
    var tuck = listOpen && lr && lr.width > 0 && lr.right + GAP > planLeft;
    var shown = ph.mapOn && !tuck;
    ps.display = shown ? 'block' : 'none';
    gb.display = shown ? 'block' : 'none';
    ph.gat.style.display = ph.gatOn ? 'block' : 'none';
    ph.mapBtn.textContent = ph.mapOn ? TEXT.hideMap : TEXT.showMap; ph.mapBtn.setAttribute('aria-pressed', String(ph.mapOn));
    ph.gatBtn.textContent = ph.gatOn ? TEXT.hideGat : TEXT.showGat; ph.gatBtn.setAttribute('aria-pressed', String(ph.gatOn));
    /* round thumbnail + name: portrait under the compass, landscape left of it */
    setIf(thumbs, 'width', 120); setIf(thumbs, 'height', 84);
    setIf(thumbs, 'top', land ? si.t : top); setIf(thumbs, 'right', land ? si.r + m + cb.size + 4 : si.r + 8);
    /* current location + view cone turning with the compass heading */
    var media = activeMediaId(), cur = null;
    ph.spots.forEach(function (b) { var on = b.getAttribute('data-pano') === media; b.classList.toggle('on', on); if (on) cur = b; });
    var cp = document.getElementById('tdv-compass'), hd = cp && !cp.className && cp.getAttribute('data-pano') === media ? cp.getAttribute('data-heading') : null;
    if (cur && hd !== null) { ph.cone.style.display = 'block'; ph.cone.style.left = cur.style.left; ph.cone.style.top = cur.style.top; ph.cone.style.transform = 'rotate(' + hd + 'deg)'; }
    else ph.cone.style.display = 'none';
  }
  function startPhone() {
    phoneCss(); phoneTick();
    setInterval(phoneTick, 200);
    requestAnimationFrame(function f(t) { phoneTick(); if (t < 4000) requestAnimationFrame(f); });
    addEventListener('resize', phoneTick); addEventListener('orientationchange', function () { setTimeout(phoneTick, 300); });
  }

  /* ---------------- start ---------------- */
  window.TDV_UI = { layout: layout, text: TEXT, ids: D };
  function boot() {
    if (!window.tour || !window.tour.player || !comp('rootPlayer')) { requestAnimationFrame(boot); return; }
    var mobile = !!(window.TDV && TDV.PlayerAPI && TDV.PlayerAPI.mobile);
    if (mobile) { if (comp(P.listBtn)) startPhone(); else requestAnimationFrame(boot); }
    else if (comp(D.mapBtn)) startDesktop();
    else requestAnimationFrame(boot);           /* skin not built yet: retry next frame so the labels are set before the first paint */
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
