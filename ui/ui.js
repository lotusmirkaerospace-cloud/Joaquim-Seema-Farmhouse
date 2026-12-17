/* Location picker, layers drawer, floor plan and responsive layout for the 3DVista tour.
   Loaded after compass/compass.js. Works by polling component state (every 200 ms), so every control
   always follows the real visibility, whatever changed it.
   Two modes:  COMPACT = phone skin always, or desktop skin narrower than 640 px:
                 location dropdown top left, layers drawer tab on the left edge, compass top right.
               WIDE = desktop skin otherwise: the skin's own location buttons in the left column,
                 layers drawer as a tab at the head of that column sliding out to the right.
   Sections:  SHARED helpers  |  SHARED UI (dropdown + drawer)  |  DESKTOP adapter (script_general.js)
              |  PHONE adapter (script_mobile.js, ids end in _mobile)  |  start  */
(function () {
  'use strict';

  /* ---------------- SHARED ---------------- */
  var NARROW_W = 640, SHORT_H = 500;           /* same breakpoints as the compass CSS */
  var GAP = 8, EDGE = 12, TRIG_H = 40;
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
  function px(e, k) { return parseFloat(getComputedStyle(e)[k]) || 0; }
  function el(tag, attrs, parent) {
    var e = document.createElement(tag);
    for (var k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (parent) parent.appendChild(e);
    return e;
  }

  /* panorama id, location button id (without skin suffix), % position on the plan = the desktop map
     overlay centres (script_general.js, map 1600 x 2000). Order = the published location list. */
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
  var AERIAL = 'panorama_08B5401A_06FE_89CE_418C_5C4740BDFCC2', GAT_OVERLAY = 'overlay_441185AA_78C1_05AF_41D5_B5717DBADF31';
  var TEXT = { layers: 'Layers', plan: 'Floor plan', gatPlan: 'Gat on plan', gatView: 'Gat in view',
               on: 'On', off: 'Off', gatViewNote: 'Gat in view works in the full-plot aerial view.',
               gatPlanNote: 'Turn on the floor plan first.', choose: 'Choose location' };

  /* The plan is north-up, but its view cone was drawn from the raw camera angle. Give every location
     its true-north angle (same table as the compass) so the cone and the compass agree. */
  function alignViewCones() {
    if (typeof NORTH_OFFSETS === 'undefined') return;
    window.tour.player.getByClassName('Panorama').forEach(function (m) {
      var off = NORTH_OFFSETS[m.get('id')];
      if (typeof off === 'number') (m.get('mapLocations') || []).forEach(function (l) { l.set('angle', off); });
    });
  }

  /* ---------------- SHARED UI: location dropdown + layers drawer ----------------
     The adapter (A) supplies compact(), label(i), select(i), plan / gatPlan / gatView {get, set},
     enforce() and the wide-mode layout helpers.
     Look: the tour's own ground (#1C201C), text #F4F0E6 / #C9C3B4, hairline rules #3F4A3A,
     copper #B8734A only as the current/on marker (too dark for small text), #FFCC00 only for focus.
     "Montserrat SemiBold" is the upright face (plain "Montserrat" in fonts.css is Bold Italic).
     One 200 ms ease-out slide is the only motion. */
  var FONT = '"Montserrat SemiBold",Arial,Helvetica,sans-serif';
  var CARET = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 L6 8 L9.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEVRON_L = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M7.5 2.5 L4 6 L7.5 9.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var LAYERS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5 L14 5.5 L8 8.5 L2 5.5 Z M2 8.5 L8 11.5 L14 8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  var ui = {}, A = null, mode = null, ddOpen = false, drOpen = false, pinned = false, hoverTimer = 0, leaveTimer = 0;

  function uiCss() {
    var ground = '#1C201C', groundT = 'rgba(28,32,28,.96)', rule = '#3F4A3A';   /* open list + panels solid; trigger + tab nearly so */
    var st = document.createElement('style');
    st.textContent =
      '.tdv-ui,.tdv-ui button{font-family:' + FONT + ';font-weight:bold;font-style:normal;letter-spacing:0;}' +
      '.tdv-ui button{margin:0;border:0;color:#F4F0E6;cursor:pointer;-webkit-tap-highlight-color:transparent;text-align:left;}' +
      '.tdv-ui button:focus{outline:none;}.tdv-ui button:focus-visible{outline:2px solid #FFCC00;outline-offset:-2px;}' +
      '.tdv-ui svg{display:block;flex:none;}' +
      /* location dropdown */
      '#tdv-loc{position:fixed;z-index:11;display:none;}' +
      '#tdv-loc-btn{display:flex;align-items:center;gap:10px;box-sizing:border-box;height:40px;max-width:100%;padding:0 12px 0 14px;' +
      'border-radius:8px;background:' + groundT + ';font-size:15px;}' +
      '#tdv-loc-btn span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}' +
      '#tdv-loc-btn svg{width:12px;height:12px;color:#C9C3B4;}' +
      '#tdv-loc.open #tdv-loc-btn{border-radius:8px 8px 0 0;background:' + ground + ';}' +
      '#tdv-loc-list{display:none;position:absolute;left:0;top:40px;box-sizing:border-box;margin:0;padding:0;list-style:none;overflow-y:auto;' +
      'overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:' + ground + ';border-top:1px solid ' + rule + ';border-radius:0 0 8px 8px;}' +
      '#tdv-loc.open #tdv-loc-list{display:block;}' +
      '#tdv-loc-list li+li{border-top:1px solid ' + rule + ';}' +
      '#tdv-loc-list button{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;min-height:44px;padding:12px 14px;background:none;' +
      'font-size:14px;line-height:20px;color:#C9C3B4;}' +
      '#tdv-loc-list button::before{content:"";flex:none;width:9px;height:9px;box-sizing:border-box;border-radius:2px;}' +
      '#tdv-loc-list button[aria-current="true"]{color:#F4F0E6;}#tdv-loc-list button[aria-current="true"]::before{background:#B8734A;}' +
      /* layers drawer: a tab and a panel of three toggle rows */
      '#tdv-dr{position:fixed;z-index:11;display:none;pointer-events:none;}' +
      '#tdv-dr-tab{pointer-events:auto;display:flex;align-items:center;box-sizing:border-box;padding:0;background:none;}' +
      '#tdv-dr-tab .face{display:flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;background:' + groundT + ';color:#F4F0E6;font-size:14px;}' +
      '#tdv-dr-tab svg{width:16px;height:16px;color:#C9C3B4;}' +
      '#tdv-dr-clip{position:absolute;overflow:hidden;}' +
      '#tdv-dr-panel{pointer-events:auto;box-sizing:border-box;background:' + ground + ';visibility:hidden;transform:translateX(-101%);' +
      'transition:transform .2s ease-out,visibility 0s linear .2s;}' +
      '#tdv-dr.open #tdv-dr-panel{visibility:visible;transform:none;transition:transform .2s ease-out,visibility 0s;}' +
      '.tdv-tg{display:flex;align-items:center;gap:12px;box-sizing:border-box;min-height:44px;padding:0 14px;background:none;font-size:14px;white-space:nowrap;}' +
      '.tdv-tg .lab{flex:1;}' +
      '.tdv-tg .st{display:flex;align-items:center;gap:7px;font-size:13px;color:#C9C3B4;}' +
      '.tdv-tg .st i{width:9px;height:9px;box-sizing:border-box;border:1.5px solid #C9C3B4;border-radius:2px;}' +
      '.tdv-tg[aria-checked="true"] .st{color:#F4F0E6;}.tdv-tg[aria-checked="true"] .st i{background:#B8734A;border-color:#B8734A;}' +
      '.tdv-tg:disabled{cursor:default;color:#C9C3B4;}.tdv-tg:disabled .st{opacity:.55;}' +
      '.tdv-note{box-sizing:border-box;margin:0;padding:10px 14px 12px;font-size:13px;line-height:18px;color:#C9C3B4;white-space:normal;}' +
      '.tdv-note[hidden]{display:none;}' +
      /* COMPACT: tab on the left screen edge; tab and panel slide out together */
      '#tdv-dr.c #tdv-dr-tab{position:absolute;left:0;top:0;width:40px;height:52px;transition:transform .2s ease-out;}' +
      '#tdv-dr.c #tdv-dr-tab .face{width:28px;height:52px;border-radius:0 8px 8px 0;}' +
      '#tdv-dr.c #tdv-dr-tab .txt{display:none;}' +
      '#tdv-dr.c.open #tdv-dr-tab{transform:translateX(248px);}' +
      '#tdv-dr.c.open #tdv-dr-tab .face{border-left:1px solid ' + rule + ';background:' + ground + ';}' +
      '#tdv-dr.c #tdv-dr-clip{left:0;top:0;}' +
      '#tdv-dr.c #tdv-dr-panel{width:248px;border-radius:0 0 8px 0;}' +
      '#tdv-dr.c .tdv-tg{width:100%;}#tdv-dr.c .tdv-tg+.tdv-tg,#tdv-dr.c .tdv-note{border-top:1px solid ' + rule + ';}' +
      /* WIDE: tab at the head of the location column; strip (or stacked panel) slides out to the right */
      '#tdv-dr.w #tdv-dr-tab{height:40px;}' +
      '#tdv-dr.w #tdv-dr-tab .face{height:40px;padding:0 14px 0 12px;border-radius:8px;}' +
      '#tdv-dr.w.open:not(.stack) #tdv-dr-tab .face{border-radius:8px 0 0 8px;}' +
      '#tdv-dr.w #tdv-dr-panel{display:flex;align-items:stretch;border-radius:0 8px 8px 0;}' +
      '#tdv-dr.w .tdv-tg{min-height:40px;}' +
      '#tdv-dr.w .tdv-tg,#tdv-dr.w .tdv-note{border-left:1px solid ' + rule + ';}' +
      '#tdv-dr.w .tdv-tg,#tdv-dr.w .tdv-note{flex:none;}' +
      '#tdv-dr.w .tdv-note{display:flex;align-items:center;padding:0 14px;white-space:nowrap;}' +
      'html.tdv-dd #tdv-dr{visibility:hidden;}' +
      '#tdv-dr.w.stack #tdv-dr-panel{display:block;width:236px;border-radius:0 8px 8px 0;}' +
      '#tdv-dr.w.stack .tdv-tg{width:100%;min-height:44px;border-left:0;}' +
      '#tdv-dr.w.stack .tdv-tg+.tdv-tg,#tdv-dr.w.stack .tdv-note{border-left:0;border-top:1px solid ' + rule + ';}' +
      '#tdv-dr.w.stack .tdv-note{display:block;max-width:none;padding:10px 14px 12px;line-height:18px;white-space:normal;}' +
      '@media (prefers-reduced-motion:reduce){#tdv-dr-panel,#tdv-dr.open #tdv-dr-panel,#tdv-dr.c #tdv-dr-tab{transition:none;}}' +
      '#tdv-safe{position:fixed;visibility:hidden;pointer-events:none;top:env(safe-area-inset-top);right:env(safe-area-inset-right);' +
      'bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);}';
    document.head.appendChild(st);
  }

  function buildUi() {
    uiCss();
    ui.safe = el('div', { id: 'tdv-safe' }, document.body);
    /* location dropdown */
    var loc = el('div', { id: 'tdv-loc', 'class': 'tdv-ui' }, document.body);
    var trig = el('button', { id: 'tdv-loc-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'tdv-loc-list' }, loc);
    ui.trigText = el('span', { text: TEXT.choose }, trig);
    trig.insertAdjacentHTML('beforeend', CARET);
    var list = el('ul', { id: 'tdv-loc-list', 'aria-label': 'Locations' }, loc);
    ui.items = SPOTS.map(function (s, i) {
      var b = el('button', { type: 'button', 'data-pano': 'panorama_' + s[0] }, el('li', {}, list));
      b.addEventListener('click', function () { setDd(false); A.select(i); });
      return b;
    });
    trig.addEventListener('click', function () { setDd(!ddOpen); });
    ui.loc = loc; ui.trig = trig; ui.list = list;
    /* layers drawer */
    var dr = el('div', { id: 'tdv-dr', 'class': 'tdv-ui' }, document.body);
    var tab = el('button', { id: 'tdv-dr-tab', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'tdv-dr-panel', 'aria-label': TEXT.layers }, dr);
    var face = el('span', { 'class': 'face' }, tab);
    ui.tabIcon = el('span', {}, face);
    el('span', { 'class': 'txt', text: TEXT.layers }, face);
    var clip = el('div', { id: 'tdv-dr-clip' }, dr);
    var panel = el('div', { id: 'tdv-dr-panel', role: 'group', 'aria-label': TEXT.layers, inert: '' }, clip);
    function toggle(key, label) {
      var b = el('button', { type: 'button', role: 'switch', 'class': 'tdv-tg', 'aria-checked': 'false', 'data-key': key }, panel);
      el('span', { 'class': 'lab', text: label }, b);
      var st = el('span', { 'class': 'st' }, b); el('i', {}, st); b.stv = el('span', {}, st);
      b.addEventListener('click', function () { A[key].set(!A[key].get()); tick(); });
      return b;
    }
    ui.plan = toggle('plan', TEXT.plan); ui.gatPlan = toggle('gatPlan', TEXT.gatPlan); ui.gatView = toggle('gatView', TEXT.gatView);
    ui.note = el('p', { 'class': 'tdv-note', id: 'tdv-dr-note', hidden: '' }, panel);
    tab.addEventListener('click', function () {      /* a press pins it open, or closes it whatever opened it */
      if (drOpen) { pinned = false; setDr(false); } else { pinned = true; setDr(true); }
    });
    ui.dr = dr; ui.tab = tab; ui.clip = clip; ui.panel = panel;

    document.addEventListener('pointerdown', function (e) {       /* outside tap closes the dropdown */
      if (ddOpen && !ui.loc.contains(e.target)) setDd(false);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (ddOpen) { setDd(false); ui.trig.focus(); }
      else if (drOpen) { pinned = false; setDr(false); ui.tab.focus(); }
    });
    /* WIDE only: the mouse resting on the left screen edge slides the drawer out; it goes away
       shortly after the pointer leaves it, unless pinned by a press on the tab. */
    document.addEventListener('pointermove', function (e) {
      if (mode !== 'wide' || e.pointerType !== 'mouse') return;
      if (e.clientX <= 4) {
        clearTimeout(leaveTimer); leaveTimer = 0;
        if (!drOpen && !hoverTimer) hoverTimer = setTimeout(function () { hoverTimer = 0; setDr(true); }, 150);
        return;
      }
      clearTimeout(hoverTimer); hoverTimer = 0;
      if (!drOpen || pinned) return;
      var inside = [ui.tab, ui.panel].some(function (n) { var r = n.getBoundingClientRect();
        return e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8; });
      if (inside) { clearTimeout(leaveTimer); leaveTimer = 0; }
      else if (!leaveTimer) leaveTimer = setTimeout(function () { leaveTimer = 0; if (!pinned) setDr(false); }, 600);
    });
  }

  function setDd(open) {
    ddOpen = open;
    if (open && drOpen) { pinned = false; setDr(false); }          /* one at a time */
    ui.loc.classList.toggle('open', open);
    document.documentElement.classList.toggle('tdv-dd', open);       /* the drawer tab never shows through the open list */
    ui.trig.setAttribute('aria-expanded', String(open));
    if (open) { var cur = ui.list.querySelector('[aria-current="true"]'); if (cur) cur.scrollIntoView({ block: 'nearest' }); }
  }
  function setDr(open) {
    drOpen = open;
    if (open && ddOpen) setDd(false);
    ui.dr.classList.toggle('open', open);
    ui.tab.setAttribute('aria-expanded', String(open));
    if (open) ui.panel.removeAttribute('inert'); else ui.panel.setAttribute('inert', '');
    var ic = mode === 'compact' && open ? CHEVRON_L : LAYERS;     /* compact: layers glyph closed, chevron-left open */
    if (ui.icon !== ic) { ui.icon = ic; ui.tabIcon.innerHTML = ic; }
  }

  function renderToggle(b, on, disabled) {
    b.setAttribute('aria-checked', String(!!on));
    b.stv.textContent = on ? TEXT.on : TEXT.off;
    b.disabled = !!disabled;
  }

  function tick() {
    if (!A) return;
    var W = innerWidth, H = innerHeight, sf = ui.safe;
    var si = { t: px(sf, 'top'), r: px(sf, 'right'), b: px(sf, 'bottom'), l: px(sf, 'left') };
    var m = A.compact() ? 'compact' : 'wide';
    if (m !== mode) {                         /* entering a mode: everything closed, plan at the mode's default */
      mode = m; setDd(false); pinned = false; setDr(false);
      A.plan.set(m === 'wide');
      ui.dr.classList.toggle('c', m === 'compact'); ui.dr.classList.toggle('w', m === 'wide');
      ui.loc.style.display = m === 'compact' ? 'block' : 'none';
      ui.dr.style.display = 'block';
    }
    A.enforce();
    /* current location */
    var media = activeMediaId(), curName = null;
    ui.items.forEach(function (b, i) {
      var name = A.label(i); if (b.textContent !== name) b.textContent = name;
      var on = b.getAttribute('data-pano') === media;
      if (on) curName = name;
      if ((b.getAttribute('aria-current') === 'true') !== on) { if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    });
    if (media !== ui.lastMedia) { ui.lastMedia = media; if (ddOpen) setDd(false); }
    if (curName && ui.trigText.textContent !== curName) ui.trigText.textContent = curName;
    /* toggles */
    var planOn = A.plan.get(), inAerial = media === AERIAL;
    renderToggle(ui.plan, planOn, false);
    renderToggle(ui.gatPlan, planOn && A.gatPlan.get(), !planOn);
    renderToggle(ui.gatView, inAerial && A.gatView.get(), !inAerial);
    var note = !inAerial ? TEXT.gatViewNote : !planOn ? TEXT.gatPlanNote : '';
    if (ui.note.textContent !== note) ui.note.textContent = note;
    ui.note.hidden = !note;
    /* placement */
    var cb = compassBox();
    if (mode === 'compact') {
      var left = si.l + EDGE, top = si.t + EDGE, ls = ui.loc.style;
      ls.left = left + 'px'; ls.top = top + 'px';
      var maxW = W - si.r - cb.margin - cb.size - EDGE - left;          /* never reaches the compass */
      ui.trig.style.maxWidth = maxW + 'px';
      var lst = ui.list.style;
      lst.width = Math.min(maxW, Math.max(ui.trig.offsetWidth, 240)) + 'px';
      lst.maxHeight = Math.max(132, H - top - TRIG_H - si.b - EDGE) + 'px';
      var ds = ui.dr.style; ds.left = si.l + 'px'; ds.top = (top + TRIG_H + 24) + 'px';
      ui.dr.classList.remove('stack'); ui.clip.style.left = '';
    } else {
      var ws = ui.dr.style; ws.left = EDGE + 'px'; ws.top = EDGE + 'px';
      A.layout();
      /* strip along the top if it fits left of the thumbnail and compass, else a small stacked panel beside the column */
      var tabW = ui.tab.offsetWidth;
      ui.dr.classList.remove('stack'); ui.clip.style.left = tabW + 'px'; ui.clip.style.top = '0px';
      if (EDGE + tabW + ui.panel.scrollWidth > A.rightLimit() - EDGE) {
        ui.dr.classList.add('stack');
        ui.clip.style.left = (A.columnRight() + GAP - EDGE) + 'px';
      }
    }
  }

  /* ---------------- DESKTOP adapter (script_general.js) ---------------- */
  var D = {
    panel: 'Container_D1E6E1F2_BAF0_FDD5_1BA7_6814A12E9279',
    mapViewer: 'MapViewer',
    gatImage: 'Image_87D21F85_C0BD_3438_FE41_A151153FCC58',
    mapBtn: 'Button_4FFD389A_AC84_FA39_ACE3_DEDB82191433',
    gatBtn: 'Button_00A707B7_413F_C40B_CC15_5DDDE6FD11D7',
    list: 'Container_6FD86230_E00F_DDAD_09AC_CF1981E7B949',
    col: 'Container_4AB70596_420E_DF3F_9313_C582CE49EBB2',          /* the list's inner column: holds the gap */
    thumbs: 'Container_1BE88F0E_082F_EDB2_419B_9D245BFA54AA',
    thumbList: 'ThumbnailList_1BB670AC_082E_D4F6_419D_B742D9174C86',
    gatBar: 'Container_60F0F5B6_119E_88EE_18E1_B4B17B8DE367',
    showGat: 'Button_A9660E8A_86FE_3C8C_5C5C_DCDF918A102E',
    hideGat: 'Button_6622BE08_8E45_D41E_175E_CACB018C2771'
  };
  var PW = 300, PH = 370;
  /* The round thumbnail (75 px) sits in a skin box clipped at a height that scales with the window
     (container 18.706% high); it fits whole from about 836 px of window height, measured at any width. */
  var THUMB_MIN_H = 840;
  /* location buttons: native height and gap, and the smallest we shrink them to */
  var BTN_H = 34, BTN_GAP = 8, BTN_MIN = 26, GAP_MIN = 4;
  var COL_MAX = 16 * BTN_H + 15 * BTN_GAP, COL_MIN = 16 * BTN_MIN + 15 * GAP_MIN;   /* 664, 476 */

  /* Pure layout maths for the plan panel: full size if it fits under the compass, else shrunk to fit. */
  function layout(W, H) {
    var cb = compassBox(), top = cb.margin + cb.size + GAP;
    var narrow = W < NARROW_W, edge = narrow ? 12 : 20;
    var scale = Math.min(1, (H - edge - top) / PH, (W - 2 * edge) / PW);
    return { narrow: narrow, edge: edge, scale: scale, pw: Math.round(PW * scale), ph: Math.round(PH * scale) };
  }

  /* gat in view: drives the skin's own Show Gat / Hide Gat buttons; state is read from the overlay itself */
  function gatView(sfx) {
    return {
      get: function () { var o = comp(GAT_OVERLAY); return !!(o && o.get('enabled')); },
      set: function (on) { if (activeMediaId() !== AERIAL) return; var b = comp((on ? D.showGat : D.hideGat) + sfx); if (b) b.trigger('click'); }
    };
  }
  function selectNative(sfx) {
    return function (i) { var b = comp('Button_' + SPOTS[i][1] + sfx); if (b) b.trigger('click'); };
  }
  function nativeLabel(sfx) {
    return function (i) { var b = comp('Button_' + SPOTS[i][1] + sfx); return (b && b.get('label')) || ''; };
  }

  var desktop = {
    compact: function () { return innerWidth < NARROW_W; },
    label: nativeLabel(''),
    select: selectNative(''),
    plan: { get: function () { var p = comp(D.panel); return !!(p && p.get('visible')); },
            set: function (on) { setIf(comp(D.panel), 'visible', !!on); } },
    gatPlan: { get: function () { var i = comp(D.gatImage); return !!(i && i.get('visible')); },
               set: function (on) { setIf(comp(D.gatImage), 'visible', !!on); } },
    gatView: gatView(''),
    enforce: function () {                      /* the drawer replaces these; the tour's fades re-show some */
      setIf(comp(D.mapBtn), 'visible', false); setIf(comp(D.gatBtn), 'visible', false);
      setIf(comp(D.gatBar), 'visible', false);
      var wide = mode === 'wide';
      setIf(comp(D.list), 'visible', wide);
      setIf(comp(D.thumbs), 'visible', wide && innerHeight >= THUMB_MIN_H);   /* no room for the whole thumbnail: hide */
    },
    layout: function () {
      var L = layout(innerWidth, innerHeight), cb = compassBox();
      var panel = comp(D.panel), mv = comp(D.mapViewer), img = comp(D.gatImage), th = comp(D.thumbs), list = comp(D.list);
      setIf(panel, 'right', L.edge); setIf(panel, 'bottom', L.edge);
      setIf(panel, 'width', L.pw); setIf(panel, 'height', L.ph);
      [mv, img].forEach(function (c) {           /* same content, scaled to the panel */
        setIf(c, 'left', Math.round(10 * L.scale)); setIf(c, 'top', Math.round(10 * L.scale));
        setIf(c, 'width', Math.round(280 * L.scale)); setIf(c, 'height', Math.round(350 * L.scale));
      });
      if (mv) { setIf(mv, 'maxWidth', Math.round(280 * L.scale)); setIf(mv, 'maxHeight', Math.round(350 * L.scale)); }
      /* round thumbnail column ends left of the compass */
      setIf(th, 'right', cb.size + cb.margin + 8); setIf(th, 'width', '25%'); setIf(th, 'paddingLeft', 44);
      setIf(th, 'top', '0.07%'); setIf(th, 'height', '18.706%');
      setIf(comp(D.thumbList), 'width', Math.max(100, Math.min(300, Math.round(innerWidth * 0.25) - 44)));
      /* location column starts under the drawer tab */
      setIf(list, 'top', EDGE + TRIG_H + GAP); setIf(list, 'bottom', 20);
      /* fit the 16 buttons to the column so it never scrolls: native 34 px + 8 px gap when there is room,
         shrinking smoothly to 26 + 4 (fits from about 560 px of window height); below that the skin scrolls.
         Once the buttons fit, the skin drops its scroll offset by itself. */
      var avail = innerHeight - (EDGE + TRIG_H + GAP) - 20, n = SPOTS.length;
      var t = Math.max(0, Math.min(1, (avail - COL_MIN) / (COL_MAX - COL_MIN)));
      var bh = Math.floor(BTN_MIN + (BTN_H - BTN_MIN) * t);
      var gap = Math.max(GAP_MIN, Math.min(BTN_GAP, Math.floor((avail - n * bh) / (n - 1))));
      setIf(comp(D.col), 'gap', gap);
      SPOTS.forEach(function (s) { setIf(comp('Button_' + s[1]), 'height', bh); });
    },
    rightLimit: function () {                   /* leftmost of thumbnail and compass */
      var cb = compassBox(), th = comp(D.thumbs), lim = innerWidth - cb.margin - cb.size;
      if (th && th.get('visible')) lim = Math.min(lim, innerWidth - (cb.size + cb.margin + 8) - Math.round(innerWidth * 0.25) + 44);
      return lim;
    },
    columnRight: function () {                  /* right edge of the widest location button */
      var r = 0; SPOTS.forEach(function (s) { var e = domOf(comp('Button_' + s[1])); if (e) r = Math.max(r, e.getBoundingClientRect().right); });
      return r || 260;
    }
  };

  function startDesktop() {
    alignViewCones();
    A = desktop; buildUi(); tick();
    setInterval(tick, 200);
    requestAnimationFrame(function f() { A.enforce(); requestAnimationFrame(f); });   /* the tour's fades must never flash */
    addEventListener('resize', tick);
  }

  /* ---------------- PHONE adapter (script_mobile.js, ids end in _mobile) ----------------
     The phone skin has no floor plan, so it is drawn here in HTML from the exported images. */
  var P = { list: 'Container_6FD86230_E00F_DDAD_09AC_CF1981E7B949_mobile', listBtn: 'Button_72C012AA_AFA9_6766_A123_461496FB448E_mobile',
    thumbs: 'Container_1BE88F0E_082F_EDB2_419B_9D245BFA54AA_mobile', gatBar: 'Container_60F0F5B6_119E_88EE_18E1_B4B17B8DE367_mobile' };
  var ph = { mapOn: false, gatOn: false };
  function phoneCss() {
    var st = document.createElement('style');
    st.textContent =
      '#tdv-pmap{position:fixed;z-index:9;box-sizing:border-box;padding:6px;border-radius:8px;background:rgba(28,32,28,.72);}' +
      '#tdv-pmap .box{position:relative;width:100%;height:100%;}' +
      '#tdv-pmap img{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;user-select:none;}' +
      '#tdv-pmap .spot{position:absolute;width:28px;height:28px;margin:-14px 0 0 -14px;padding:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;}' +
      '#tdv-pmap .spot i{position:absolute;left:50%;top:50%;margin:-5px 0 0 -5px;width:10px;height:10px;border-radius:50%;background:#F28A1E;box-shadow:0 0 0 2px #fff,0 1px 3px rgba(0,0,0,.6);}' +
      '#tdv-pmap .spot.on i{background:#FFCC00;}' +
      '#tdv-pmap .spot:focus-visible{outline:2px solid #FFCC00;outline-offset:0;}' +
      '#tdv-pmap .cone{position:absolute;width:0;height:0;pointer-events:none;}' +
      '#tdv-pmap .cone svg{position:absolute;left:-30px;top:-30px;width:60px;height:60px;overflow:visible;}';
    document.head.appendChild(st);
    var pan = el('div', { id: 'tdv-pmap', role: 'region', 'aria-label': 'Floor plan' }, document.body);
    var box = el('div', { 'class': 'box' }, pan);
    el('img', { src: 'media/map_B3F8A472_8291_73DF_4EA9_2168EC4EB2D7_en_0.webp', alt: '' }, box);
    var gat = el('img', { src: 'skin/Image_87D21F85_C0BD_3438_FE41_A151153FCC58_en.png', alt: '' }, box); gat.style.display = 'none';
    var cone = el('div', { 'class': 'cone' }, box);
    cone.innerHTML = '<svg viewBox="-30 -30 60 60"><path d="M0 0 L-13 -26 A29 29 0 0 1 13 -26 Z" fill="rgba(255,204,0,.45)" stroke="#FFCC00" stroke-width="1"/></svg>';
    ph.spots = SPOTS.map(function (s, i) {
      var b = el('button', { type: 'button', 'class': 'spot', 'data-pano': 'panorama_' + s[0], 'aria-label': phone.label(i) || 'Location' }, box);
      b.style.left = s[2] + '%'; b.style.top = s[3] + '%';
      el('i', {}, b);
      b.addEventListener('click', function (e) { e.stopPropagation(); phone.select(i); });
      return b;
    });
    ph.pan = pan; ph.gat = gat; ph.cone = cone;
  }
  function phoneLayout() {
    var W = innerWidth, H = innerHeight, land = W > H, cb = compassBox(), sf = ui.safe;
    var si = { t: px(sf, 'top'), r: px(sf, 'right'), b: px(sf, 'bottom') };
    var top = si.t + cb.margin + cb.size + GAP, right = si.r + 12, bottom = si.b + 12;
    /* plan: same size and place as before: portrait ~48% of the width, landscape fits the height under the compass */
    var pw;
    if (!land) { pw = Math.round(Math.min(W * 0.48, (H - top - bottom - 2 * (TRIG_H + GAP)) * 0.8)); }
    else { pw = Math.round(Math.min((H - top - bottom) * 0.8, W * 0.3)); }
    var phh = Math.round(pw / 0.8);
    var ps = ph.pan.style; ps.width = pw + 'px'; ps.height = phh + 'px'; ps.right = right + 'px'; ps.bottom = bottom + 'px';
    /* tap area of each dot: at most 28 px, never reaching a neighbouring dot's centre (nearest distance in px) */
    var bw = pw - 12, bh = phh - 12;
    if (ph.sized !== bw + 'x' + bh) { ph.sized = bw + 'x' + bh;
      ph.spots.forEach(function (b, i) { var d = 28;
        SPOTS.forEach(function (o, j) { if (j !== i) d = Math.min(d, Math.hypot((o[2] - SPOTS[i][2]) * bw / 100, (o[3] - SPOTS[i][3]) * bh / 100)); });
        var sz = Math.max(10, Math.floor(d)); b.style.width = b.style.height = sz + 'px'; b.style.margin = (-sz / 2) + 'px 0 0 ' + (-sz / 2) + 'px'; }); }
    ps.display = ph.mapOn ? 'block' : 'none';
    ph.gat.style.display = ph.gatOn ? 'block' : 'none';
    /* current location + view cone turning with the compass heading */
    var media = activeMediaId(), cur = null;
    ph.spots.forEach(function (b) { var on = b.getAttribute('data-pano') === media; b.classList.toggle('on', on); if (on) cur = b; });
    var cp = document.getElementById('tdv-compass'), hd = cp && !cp.className && cp.getAttribute('data-pano') === media ? cp.getAttribute('data-heading') : null;
    if (cur && hd !== null) { ph.cone.style.display = 'block'; ph.cone.style.left = cur.style.left; ph.cone.style.top = cur.style.top; ph.cone.style.transform = 'rotate(' + hd + 'deg)'; }
    else ph.cone.style.display = 'none';
  }
  var phone = {
    compact: function () { return true; },
    label: nativeLabel('_mobile'),
    select: selectNative('_mobile'),
    plan: { get: function () { return ph.mapOn; }, set: function (on) { ph.mapOn = !!on; if (ph.pan) phoneLayout(); } },
    gatPlan: { get: function () { return ph.gatOn; }, set: function (on) { ph.gatOn = !!on; if (ph.pan) phoneLayout(); } },
    gatView: gatView('_mobile'),
    enforce: function () {                      /* dropdown + drawer replace these; the tour's fades re-show some */
      setIf(comp(P.list), 'visible', false); setIf(comp(P.listBtn), 'visible', false);
      setIf(comp(P.gatBar), 'visible', false); setIf(comp(P.thumbs), 'visible', false);
    }
  };
  function startPhone() {
    A = phone; buildUi(); phoneCss(); tick(); phoneLayout();
    function both() { tick(); phoneLayout(); }
    setInterval(both, 200);
    requestAnimationFrame(function f(t) { phone.enforce(); if (t < 4000) phoneLayout(); requestAnimationFrame(f); });
    addEventListener('resize', both);
    addEventListener('orientationchange', function () { setTimeout(both, 300); });
  }

  /* ---------------- start ---------------- */
  window.TDV_UI = { layout: layout, text: TEXT, ids: D, spots: SPOTS };
  function boot() {
    if (!window.tour || !window.tour.player || !comp('rootPlayer')) { requestAnimationFrame(boot); return; }
    var mobile = !!(window.TDV && TDV.PlayerAPI && TDV.PlayerAPI.mobile);
    if (mobile) { if (comp(P.listBtn)) startPhone(); else requestAnimationFrame(boot); }
    else if (comp(D.mapBtn)) startDesktop();
    else requestAnimationFrame(boot);           /* skin not built yet: retry next frame */
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
