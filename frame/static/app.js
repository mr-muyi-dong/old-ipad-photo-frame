/* Old iPad Photo Frame — ES5 only (iOS 9 Safari). No frameworks.
   Memory discipline: ONE <img>, previous src cleared, only the next
   photo is preloaded, no periodic page reload.
   Settings flow: 1) admin password 2) connect NAS account 3) tabbed
   settings （播放來源 cards with thumbnails / 播放方式 / 天氣地點 / 帳號）. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  function deviceId() {
    var id = null;
    try { id = window.localStorage.getItem("frameDevice"); } catch (e) {}
    if (!id) {
      var m = document.cookie.match(/frameDevice=([A-Za-z0-9_-]+)/);
      if (m) id = m[1];
    }
    if (!id) {
      id = "dev-" + Math.random().toString(36).substring(2, 10);
      try { window.localStorage.setItem("frameDevice", id); } catch (e) {}
      document.cookie = "frameDevice=" + id + "; path=/; max-age=31536000";
    }
    return id;
  }
  var DEVICE = deviceId();

  function xhr(method, url, body, done) {
    var req = new XMLHttpRequest();
    req.open(method, url, true);
    req.setRequestHeader("X-Frame-Request", "1");
    if (body) req.setRequestHeader("Content-Type", "application/json");
    req.onreadystatechange = function () {
      if (req.readyState !== 4) return;
      var data = null;
      try { data = JSON.parse(req.responseText); } catch (e) {}
      done(req.status, data);
    };
    req.onerror = function () { done(0, null); };
    req.send(body ? JSON.stringify(body) : null);
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function hasClass(el, name) { return (" " + el.className + " ").indexOf(" " + name + " ") >= 0; }
  function addClass(el, name) { if (!hasClass(el, name)) el.className += (el.className ? " " : "") + name; }
  function removeClass(el, name) {
    el.className = (" " + el.className + " ").replace(" " + name + " ", " ").replace(/^\s+|\s+$/g, "");
  }
  function show(el, visible) { el.className = visible ? removeHidden(el.className) : addHidden(el.className); }
  function addHidden(c) { return hasClass({ className: c }, "hidden") ? c : c + " hidden"; }
  function removeHidden(c) { return (" " + c + " ").replace(" hidden ", " ").replace(/^\s+|\s+$/g, ""); }

  var state = null;
  var settings = null;
  var draft = null;
  var playlist = [];
  var index = -1;
  var timer = null;
  var preloader = null;
  var failures = 0;
  var currentTab = "source";
  var currentSeg = "people";
  var albumsLoaded = false;

  /* ---------- playback ---------- */
  function photoUrl(token) { return "/api/photo/" + token + "?w=" + settings.width; }

  function showNext() {
    if (!playlist.length) return;
    index = (index + 1) % playlist.length;
    var img = $("photo");
    var url = photoUrl(playlist[index]);
    img.style.opacity = "0";
    window.setTimeout(function () {
      img.removeAttribute("src");
      img.src = url;
      img.style.opacity = "1";
      $("blur").style.backgroundImage = settings.fit === "contain" ? "url(" + url + ")" : "none";
      preloadNext();
    }, 350);
    window.clearTimeout(timer);
    timer = window.setTimeout(showNext, settings.interval * 1000);
  }

  function preloadNext() {
    if (playlist.length < 2) return;
    preloader = new Image();
    preloader.src = photoUrl(playlist[(index + 1) % playlist.length]);
  }

  function loadPlaylist() {
    xhr("GET", "/api/playlist?device=" + DEVICE, null, function (status, data) {
      if (status === 200 && data && data.photos && data.photos.length) {
        playlist = data.photos;
        index = -1;
        failures = 0;
        $("empty").style.display = "none";
        showNext();
      } else {
        playlist = [];
        showEmpty();
        window.setTimeout(loadPlaylist, 60000);
      }
    });
  }

  function showEmpty() {
    $("empty").style.display = "block";
    if (state && state.setup_needed) {
      $("emptyText").innerHTML = "第一次使用，照著步驟設定就好：先設密碼，再連接 NAS，最後選照片。";
    } else if (state && !state.accounts.length) {
      $("emptyText").innerHTML = "還沒連接 NAS，點下面按鈕開始設定。";
    } else {
      $("emptyText").innerHTML = "還沒有選好要播的照片，點下面按鈕選人物或相簿。";
    }
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  var WEEK = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

  function tickClock() {
    var now = new Date();
    $("clock").innerHTML = pad(now.getHours()) + ":" + pad(now.getMinutes());
    $("date").innerHTML = (now.getMonth() + 1) + "月" + now.getDate() + "日 " + WEEK[now.getDay()];
    if (settings) {
      $("corner").style.display = settings.show_clock ? "block" : "none";
      var h = now.getHours();
      var night = false;
      if (settings.night_start !== settings.night_end) {
        if (settings.night_start < settings.night_end) {
          night = h >= settings.night_start && h < settings.night_end;
        } else {
          night = h >= settings.night_start || h < settings.night_end;
        }
      }
      document.body.className = night ? "night" : "";
    }
  }

  function loadWeather() {
    if (!settings || !settings.show_weather) { $("weather").innerHTML = ""; return; }
    xhr("GET", "/api/weather?device=" + DEVICE, null, function (status, data) {
      if (status === 200 && data && data.temp !== null && data.temp !== undefined) {
        $("weather").innerHTML = data.place + " " + Math.round(data.temp) + "° " + data.text;
      }
    });
  }

  /* ---------- panel flow ---------- */
  function msg(text) { $("msg").innerHTML = text || ""; }
  function wizardMsg(text) { $("wizardMsg").innerHTML = text || ""; }
  function markDirty() { msg("改好了，記得按右邊「儲存設定」。"); }

  function openPanel() {
    $("panel").style.display = "block";
    refreshPanel();
  }
  function closePanel() { $("panel").style.display = "none"; }

  function setStep(active) {
    var i;
    for (i = 1; i <= 3; i++) {
      var el = $("stepDot" + i);
      el.className = "step" + (i === active ? " active" : (i < active ? " done" : ""));
    }
  }

  function refreshPanel() {
    xhr("GET", "/api/state?device=" + DEVICE, null, function (status, data) {
      if (status !== 200 || !data) return;
      state = data;
      settings = data.settings;
      var ready = data.authed && data.accounts.length > 0;
      show($("wizard"), !ready);
      show($("settingsView"), ready);
      show($("saveBar"), ready);
      if (!ready) {
        var step = data.setup_needed || !data.authed ? 1 : 2;
        setStep(step);
        show($("setupBox"), data.setup_needed);
        show($("loginBox"), !data.setup_needed && !data.authed);
        show($("wizardAccountBox"), data.authed && !data.accounts.length);
        if (data.dsm_url) $("wDsmUrl").value = data.dsm_url;
      } else {
        fillForm();
      }
    });
  }

  function cloneSettings(s) {
    return {
      people: s.people.slice(), albums: s.albums.slice(),
      interval: s.interval, shuffle: s.shuffle, fit: s.fit, width: s.width,
      night_start: s.night_start, night_end: s.night_end,
      show_clock: s.show_clock, show_weather: s.show_weather,
      lat: s.lat, lon: s.lon, place: s.place
    };
  }

  function fillForm() {
    draft = cloneSettings(settings);
    albumsLoaded = false;
    $("dsmUrl").value = state.dsm_url || "";
    renderAccounts();
    syncPlayControls();
    syncWeatherControls();
    switchTab(currentTab);
    loadCards("/api/people", "peopleGrid", "people");
    updateSelectedCount();
  }

  /* ---------- tab 1: source cards ---------- */
  function selectedSet(kind) {
    var set = {};
    var list = draft[kind];
    for (var i = 0; i < list.length; i++) set[list[i]] = true;
    return set;
  }

  function updateSelectedCount() {
    var n = draft.people.length + draft.albums.length;
    $("selectedCount").innerHTML = n
      ? "已選 " + n + " 個（人物 " + draft.people.length + "、相簿 " + draft.albums.length + "）"
      : "還沒選，點下面的卡片選一個吧。";
  }

  function thumbUrl(account, kind, item) {
    if (kind === "people") {
      return "/api/thumb?account=" + encodeURIComponent(account) +
        "&person=" + encodeURIComponent(item.name);
    }
    return "/api/thumb?account=" + encodeURIComponent(account) + "&album=" + item.id;
  }

  function loadCards(url, gridId, kind) {
    var grid = $(gridId);
    grid.innerHTML = '<p class="empty-note">載入中…</p>';
    xhr("GET", url, null, function (status, data) {
      if (status !== 200 || !data) {
        grid.innerHTML = '<p class="err">載入失敗，請確認 NAS 有開機，再重新開啟設定。</p>';
        return;
      }
      var selected = selectedSet(kind);
      var html = "";
      var any = false;
      for (var i = 0; i < data.accounts.length; i++) {
        var acct = data.accounts[i];
        if (acct.error) {
          html += '<p class="err">' + escapeHtml(acct.account) + "：" + escapeHtml(acct.error) + "</p>";
          continue;
        }
        for (var j = 0; j < acct.items.length; j++) {
          var item = acct.items[j];
          var key = kind === "people"
            ? acct.account + "|" + item.name
            : acct.account + "|" + item.id + "|" + item.name;
          any = true;
          html += '<div class="card' + (selected[key] ? " selected" : "") + '" data-key="' +
            escapeHtml(key) + '" data-kind="' + kind + '"><div class="card-inner">' +
            '<div class="card-thumb"><span class="card-initial">' +
            escapeHtml(item.name.substring(0, 1)) + '</span>' +
            '<img alt="" data-src="' + escapeHtml(thumbUrl(acct.account, kind, item)) + '">' +
            '<span class="card-badge">&#10003;</span></div>' +
            '<div class="card-meta"><div class="card-name">' + escapeHtml(item.name) + "</div>" +
            '<div class="card-sub">' + escapeHtml(acct.account) + " · " + item.count + " 張</div>" +
            "</div></div></div>";
        }
      }
      if (!any && !html) {
        html = kind === "people"
          ? '<p class="empty-note">還沒有人物。請先在 Synology Photos 的「人物」相簿裡，把家人命名好，再回來這裡。</p>'
          : '<p class="empty-note">還沒有相簿。可以在 Synology Photos 建立相簿，或改選「人物」。</p>';
      }
      grid.innerHTML = html;
      bindCards(grid);
      if (kind === currentSeg) loadThumbs(grid);
    });
  }

  function loadThumbs(grid) {
    var imgs = grid.getElementsByTagName("img");
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        var src = img.getAttribute("data-src");
        if (!src || img.getAttribute("src")) return;
        img.onerror = function () { img.style.display = "none"; };
        img.src = src;
      })(imgs[i]);
    }
  }

  function bindCards(grid) {
    var cards = grid.getElementsByTagName("div");
    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        if (!hasClass(card, "card")) return;
        card.onclick = function () {
          var key = card.getAttribute("data-key");
          var kind = card.getAttribute("data-kind");
          var list = draft[kind];
          var at = list.indexOf(key);
          if (at >= 0) {
            list.splice(at, 1);
            removeClass(card, "selected");
          } else {
            list.push(key);
            addClass(card, "selected");
          }
          updateSelectedCount();
          markDirty();
        };
      })(cards[i]);
    }
  }

  function switchSeg(seg) {
    currentSeg = seg;
    $("segPeople").className = "seg" + (seg === "people" ? " active" : "");
    $("segAlbums").className = "seg" + (seg === "albums" ? " active" : "");
    show($("peopleGrid"), seg === "people");
    show($("albumGrid"), seg === "albums");
    if (seg === "albums" && !albumsLoaded) {
      albumsLoaded = true;
      loadCards("/api/albums", "albumGrid", "albums");
    } else {
      loadThumbs(seg === "people" ? $("peopleGrid") : $("albumGrid"));
    }
  }

  /* ---------- tabs ---------- */
  function switchTab(tab) {
    currentTab = tab;
    var names = ["source", "play", "weather", "account"];
    for (var i = 0; i < names.length; i++) {
      $("tabBtn-" + names[i]).className = "tab" + (names[i] === tab ? " active" : "");
      show($("tab-" + names[i]), names[i] === tab);
    }
    if (tab === "source") switchSeg(currentSeg);
  }

  /* ---------- tab 2: playback ---------- */
  function syncChips(boxId, value) {
    var btns = $(boxId).getElementsByTagName("button");
    for (var i = 0; i < btns.length; i++) {
      btns[i].className = "chip" + (parseInt(btns[i].getAttribute("data-v"), 10) === value ? " active" : "");
    }
  }

  function hourLabel(h) {
    if (h === 0) return "午夜 12 點";
    if (h < 12) return "上午 " + h + " 點";
    if (h === 12) return "中午 12 點";
    return "下午 " + (h - 12) + " 點";
  }

  function syncPlayControls() {
    $("interval").value = draft.interval;
    syncChips("intervalChips", draft.interval);
    syncChips("widthChips", draft.width);
    $("shuffle").checked = draft.shuffle;
    $("showClock").checked = draft.show_clock;
    $("fitContain").className = "fit-card" + (draft.fit === "contain" ? " active" : "");
    $("fitFill").className = "fit-card" + (draft.fit === "fill" ? " active" : "");
    var nightOn = draft.night_start !== draft.night_end;
    $("nightOn").checked = nightOn;
    $("nightStart").value = String(draft.night_start);
    $("nightEnd").value = String(draft.night_end);
    $("nightHours").style.display = nightOn ? "block" : "none";
  }

  /* ---------- tab 3: weather ---------- */
  var CITIES = [
    ["台北",25.033,121.565],["新北",25.012,121.465],["桃園",24.993,121.301],
    ["台中",24.137,120.687],["台南",22.999,120.227],["高雄",22.620,120.312],
    ["基隆",25.128,121.742],["新竹",24.804,120.971],["苗栗",24.560,120.821],
    ["彰化",24.075,120.544],["南投",23.915,120.686],["雲林",23.709,120.431],
    ["嘉義",23.480,120.449],["屏東",22.677,120.488],["宜蘭",24.759,121.753],
    ["花蓮",23.977,121.604],["台東",22.758,121.144],["澎湖",23.571,119.579],
    ["金門",24.437,118.317],["連江",26.160,119.949],
    ["香港",22.319,114.169],["澳門",22.199,113.544],["東京",35.677,139.694],
    ["大阪",34.693,135.502],["首爾",37.566,126.978],["新加坡",1.352,103.820]
  ];

  function syncWeatherControls() {
    $("showWeather").checked = draft.show_weather;
    $("currentPlace").innerHTML = escapeHtml(draft.place);
    $("lat").value = draft.lat;
    $("lon").value = draft.lon;
    var btns = $("cityGrid").getElementsByTagName("button");
    for (var i = 0; i < btns.length; i++) {
      btns[i].className = "city-btn" + (btns[i].getAttribute("data-name") === draft.place ? " active" : "");
    }
  }

  function setPlace(name, lat, lon) {
    draft.place = name;
    draft.lat = lat;
    draft.lon = lon;
    syncWeatherControls();
    markDirty();
  }

  /* ---------- tab 4: accounts ---------- */
  function renderAccounts() {
    var html = "";
    for (var i = 0; i < state.accounts.length; i++) {
      html += '<div class="acct"><span class="acct-name">' + escapeHtml(state.accounts[i]) +
        '</span><button class="acct-remove" type="button" data-user="' +
        escapeHtml(state.accounts[i]) + '">移除</button></div>';
    }
    $("accountList").innerHTML = html || '<p class="empty-note">還沒有帳號。</p>';
    var btns = $("accountList").getElementsByTagName("button");
    for (var j = 0; j < btns.length; j++) {
      (function (btn) {
        btn.onclick = function () {
          var user = btn.getAttribute("data-user");
          if (!window.confirm("確定要移除帳號「" + user + "」嗎？這個帳號的照片就不會再播了。")) return;
          xhr("POST", "/api/accounts/remove", { user: user }, function (status) {
            if (status === 200) { msg("帳號已移除。"); refreshPanel(); }
            else msg("移除失敗，請再試一次。");
          });
        };
      })(btns[j]);
    }
  }

  function addAccount(urlId, userId, pwId, report) {
    report("連接 NAS 中，請稍等…");
    xhr("POST", "/api/accounts", {
      dsm_url: $(urlId).value, user: $(userId).value, password: $(pwId).value
    }, function (status, data) {
      $(pwId).value = "";
      if (status === 200) {
        report("");
        refreshPanel();
      } else {
        report((data && data.error) || "連接失敗，請檢查位址和帳號密碼。");
      }
    });
  }

  /* ---------- wiring ---------- */
  function bindChips(boxId, apply) {
    var btns = $(boxId).getElementsByTagName("button");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.onclick = function () {
          apply(parseInt(btn.getAttribute("data-v"), 10));
          markDirty();
        };
      })(btns[i]);
    }
  }

  function buildStaticControls() {
    var html = "";
    var i;
    for (i = 0; i < 24; i++) html += '<option value="' + i + '">' + hourLabel(i) + "</option>";
    $("nightStart").innerHTML = html;
    $("nightEnd").innerHTML = html;

    html = "";
    for (i = 0; i < CITIES.length; i++) {
      html += '<button class="city-btn" type="button" data-i="' + i + '" data-name="' +
        escapeHtml(CITIES[i][0]) + '">' + escapeHtml(CITIES[i][0]) + "</button>";
    }
    $("cityGrid").innerHTML = html;
    var btns = $("cityGrid").getElementsByTagName("button");
    for (i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.onclick = function () {
          var c = CITIES[parseInt(btn.getAttribute("data-i"), 10)];
          setPlace(c[0], c[1], c[2]);
          $("placeResults").innerHTML = "";
        };
      })(btns[i]);
    }
  }

  function bind() {
    document.body.addEventListener("click", function () {
      if ($("panel").style.display === "block") return;
      openPanel();
    }, false);
    $("panel").addEventListener("click", function (e) { e.stopPropagation(); }, false);
    $("closeBtn").onclick = closePanel;
    $("emptyBtn").onclick = function (e) { e.stopPropagation(); openPanel(); };

    $("setupBtn").onclick = function () {
      xhr("POST", "/api/setup", { password: $("setupPw").value }, function (status, data) {
        if (status === 200) { $("setupPw").value = ""; wizardMsg(""); refreshPanel(); }
        else wizardMsg((data && data.error) || "設定失敗，請再試一次。");
      });
    };
    $("loginBtn").onclick = function () {
      xhr("POST", "/api/login", { password: $("loginPw").value }, function (status, data) {
        if (status === 200) { $("loginPw").value = ""; wizardMsg(""); refreshPanel(); }
        else wizardMsg((data && data.error) || "登入失敗。");
      });
    };
    $("wAddAccountBtn").onclick = function () {
      addAccount("wDsmUrl", "wDsmUser", "wDsmPw", wizardMsg);
    };
    $("addAccountBtn").onclick = function () {
      addAccount("dsmUrl", "dsmUser", "dsmPw", msg);
    };

    var names = ["source", "play", "weather", "account"];
    for (var i = 0; i < names.length; i++) {
      (function (name) {
        $("tabBtn-" + name).onclick = function () { switchTab(name); };
      })(names[i]);
    }
    $("segPeople").onclick = function () { switchSeg("people"); };
    $("segAlbums").onclick = function () { switchSeg("albums"); };

    bindChips("intervalChips", function (v) {
      draft.interval = v;
      $("interval").value = v;
      syncChips("intervalChips", v);
    });
    $("interval").onchange = function () {
      var v = parseInt($("interval").value, 10);
      if (v >= 5 && v <= 3600) { draft.interval = v; syncChips("intervalChips", v); markDirty(); }
    };
    bindChips("widthChips", function (v) {
      draft.width = v;
      syncChips("widthChips", v);
    });
    $("fitContain").onclick = function () { draft.fit = "contain"; syncPlayControls(); markDirty(); };
    $("fitFill").onclick = function () { draft.fit = "fill"; syncPlayControls(); markDirty(); };
    $("shuffle").onclick = function () { draft.shuffle = $("shuffle").checked; markDirty(); };
    $("showClock").onclick = function () { draft.show_clock = $("showClock").checked; markDirty(); };
    $("showWeather").onclick = function () { draft.show_weather = $("showWeather").checked; markDirty(); };
    $("nightOn").onclick = function () {
      if ($("nightOn").checked) {
        if (draft.night_start === draft.night_end) { draft.night_start = 23; draft.night_end = 7; }
      } else {
        draft.night_end = draft.night_start;
      }
      syncPlayControls();
      markDirty();
    };
    $("nightStart").onchange = function () {
      draft.night_start = parseInt($("nightStart").value, 10); markDirty();
    };
    $("nightEnd").onchange = function () {
      draft.night_end = parseInt($("nightEnd").value, 10); markDirty();
    };
    $("lat").onchange = function () {
      var v = parseFloat($("lat").value);
      if (!isNaN(v)) { draft.lat = v; markDirty(); }
    };
    $("lon").onchange = function () {
      var v = parseFloat($("lon").value);
      if (!isNaN(v)) { draft.lon = v; markDirty(); }
    };

    $("placeSearchBtn").onclick = function () {
      var q = $("placeSearch").value;
      if (!q) { msg("請先輸入地名。"); return; }
      $("placeResults").innerHTML = '<p class="empty-note">搜尋中…</p>';
      xhr("GET", "/api/geocode?q=" + encodeURIComponent(q), null, function (status, data) {
        if (status !== 200 || !data || !data.results.length) {
          $("placeResults").innerHTML = '<p class="err">找不到這個地點，換個寫法試試。</p>';
          return;
        }
        var html = "";
        for (var i = 0; i < data.results.length; i++) {
          var r = data.results[i];
          var label = r.name + (r.admin ? " · " + r.admin : "") + (r.country ? " · " + r.country : "");
          html += '<button type="button" class="placePick" data-i="' + i + '">' +
            escapeHtml(label) + "</button>";
        }
        $("placeResults").innerHTML = html;
        var btns = $("placeResults").getElementsByTagName("button");
        for (var j = 0; j < btns.length; j++) {
          (function (btn) {
            btn.onclick = function () {
              var r = data.results[parseInt(btn.getAttribute("data-i"), 10)];
              setPlace(r.name, r.lat, r.lon);
              $("placeResults").innerHTML = "";
            };
          })(btns[j]);
        }
      });
    };

    $("saveBtn").onclick = function () {
      if (!draft.people.length && !draft.albums.length) {
        switchTab("source");
        msg("還沒選照片喔，先點一張卡片選人物或相簿。");
        return;
      }
      xhr("POST", "/api/settings", { device: DEVICE, settings: draft }, function (status, data) {
        if (status === 200 && data) {
          settings = data.settings;
          $("photo").className = settings.fit;
          msg("已儲存，開始播放。");
          loadPlaylist();
          loadWeather();
          tickClock();
          window.setTimeout(closePanel, 900);
        } else {
          msg((data && data.error) || "儲存失敗，請再試一次。");
        }
      });
    };

    $("photo").onerror = function () {
      failures++;
      if (failures < 20 && playlist.length) window.setTimeout(showNext, 800);
    };
  }

  function init() {
    buildStaticControls();
    bind();
    xhr("GET", "/api/state?device=" + DEVICE, null, function (status, data) {
      if (status === 200 && data) {
        state = data;
        settings = data.settings;
        $("photo").className = settings.fit;
      }
      tickClock();
      loadWeather();
      loadPlaylist();
    });
    window.setInterval(tickClock, 10000);
    window.setInterval(loadWeather, 1800000);
    window.setInterval(function () {
      if (!playlist.length) loadPlaylist();
    }, 300000);
    window.setTimeout(function () { $("hint").style.display = "none"; }, 12000);
  }
  init();
})();
