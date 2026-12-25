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

  /* ---------- i18n: zh-TW (default) / zh-CN / en / ja ---------- */
  var I18N = {
    "zh-TW": {
      appTitle:"電子相框", gearLabel:"設定在這裡", deviceSettings:"這台裝置的設定", deviceSettingsDesc:"每台 iPad 可以播不同照片；NAS 帳號是全家共用的。改了會自動儲存。", play:"▶ 開始播放", saving:"儲存中…", savedAt:"✓ 已儲存 {time}", saveRetry:"儲存失敗，點這裡重試", retry:"再試一次", pickFirst:"先選至少一個人物或相簿",fullscreen:"全螢幕", loading:"載入中…", startSetup:"開始設定",
      settingsTitle:"相框設定", language:"語言", adminPassword:"管理密碼",
      connectNas:"連接 NAS", choosePhotos:"選照片", step1Title:"第 1 步：設定管理密碼",
      step1Desc:"之後要改設定，就輸入這個密碼。請設定至少 8 個字，自己記得住就好。",
      pwPlaceholder:"至少 8 個字", next:"下一步", loginTitle:"輸入管理密碼",
      loginDesc:"輸入你之前設定的管理密碼，才能改設定。", login:"登入",
      step2Title:"第 2 步：連接 NAS",
      step2Desc:"輸入 NAS 的位址和帳號密碼，照片會從 Synology Photos 來。密碼只用來登入一次，不會存檔。",
      nasUrl:"NAS 位址", nasUrlHint:"請用 http 開頭（不是 https），例如 http://192.168.1.10:5000", nasUser:"NAS 帳號", nasPassword:"NAS 密碼", connectNext:"連接，下一步",
      wizardAccountNote:"家裡有兩個帳號（例如你和家人各一個）沒關係，先連一個，之後在「帳號」分頁再加。",
      tabSource:"播放來源", tabPlay:"播放方式", tabWeather:"天氣地點", tabAccount:"帳號",
      sourceLead:"點卡片選要播的照片，再點一次取消。可以選很多個。", people:"人物", albums:"相簿",
      intervalTitle:"每張照片停多久？", sec10:"10 秒", sec30:"30 秒", min1:"1 分鐘", min5:"5 分鐘",
      intervalCustom:"或自己填秒數（5 到 3600）", fitTitle:"照片怎麼顯示？", fitContain:"完整顯示",
      fitContainDesc:"整張都看得到，左右虛化填滿", fitFill:"填滿畫面", fitFillDesc:"畫面滿版，上下可能被裁掉",
      shuffle:"隨機播放", shuffleDesc:"開：亂序播；關：照順序播", showClock:"顯示時鐘",
      showClockDesc:"畫面左下角的時鐘和日期", widthTitle:"照片大小", widthDesc:"老 iPad 選小一點比較不會當機。",
      w800:"800 最省力", w1024:"1024 mini 用", w1536:"1536 Air 用", w2048:"2048 新平板",
      night:"夜間模式", nightDesc:"晚上自動變暗，只留大時鐘", nightStart:"幾點開始變暗", nightEnd:"幾點恢復正常",
      showWeather:"顯示天氣", showWeatherDesc:"畫面左下角顯示溫度", currentPlace:"目前地點：",
      chooseCity:"選城市", cityNotFound:"找不到你的城市？",
      searchPlaceLabel:"輸入地名搜尋（英文較準，例如 Taoyuan、Tokyo）", searchPlace:"搜尋地點",
      lat:"緯度（進階，一般不用改）", lon:"經度（進階，一般不用改）",
      connectedAccounts:"已連接的 NAS 帳號", addAccountTitle:"再加一個帳號",
      addAccountDesc:"家人也有自己的 Synology Photos 帳號時，在這裡加上，人物和相簿就會一起出現。",
      passwordNote:"密碼只用來登入一次，不會存檔。", addAccount:"新增帳號",
      emptySetup:"第一次使用，照著步驟設定就好：先設密碼，再連接 NAS，最後選照片。",
      emptyNoAccount:"還沒連接 NAS，點下面按鈕開始設定。",
      emptyNoPhotos:"還沒有選好要播的照片，點下面按鈕選人物或相簿。",
       photosUnit:"張",
      selectedCount:"已選 {n} 個（人物 {p}、相簿 {a}）", selectedNone:"還沒選，點下面的卡片選一個吧。",
      loadFailed:"載入失敗，請確認 NAS 有開機，再重新開啟設定。",
      noPeople:"還沒有人物。請先在 Synology Photos 的「人物」相簿裡，把家人命名好，再回來這裡。",
      noAlbums:"還沒有相簿。可以在 Synology Photos 建立相簿，或改選「人物」。",
      midnight:"午夜 12 點", am:"上午 {h} 點", noon:"中午 12 點", pm:"下午 {h} 點",
      remove:"移除", noAccounts:"還沒有帳號。",
      confirmRemove:"確定要移除帳號「{user}」嗎？這個帳號的照片就不會再播了。",
      removed:"帳號已移除。", removeFailed:"移除失敗，請再試一次。",
      connecting:"連接 NAS 中，請稍等…", connectFailed:"連接失敗，請檢查位址和帳號密碼。",
      setupFailed:"設定失敗，請再試一次。", loginFailed:"登入失敗。",
      enterPlace:"請先輸入地名。", searching:"搜尋中…", placeNotFound:"找不到這個地點，換個寫法試試。",
      pickPhotoFirst:"還沒選照片喔，先點一張卡片選人物或相簿。",
      saveFailed:"儲存失敗，請再試一次。",
      homeStepLabel:"主畫面", homeTitle:"最後一步：放到主畫面",
      homeDesc:"直接在瀏覽器播，上面會有網址列佔畫面。放到主畫面後，從圖示開啟就是全螢幕播放。",
      homeIosTitle:"iPad / iPhone（Safari）",
      homeIos:"點分享按鈕（方框向上箭頭）→「加入主畫面」→「新增」。之後從主畫面的 Muyi 圖示開啟，就沒有網址列，全螢幕播放。",
      homeAndroidTitle:"Android（Chrome）",
      homeAndroid:"點右上角選單（⋮）→「加到主畫面」或「安裝應用程式」。之後從主畫面的 Muyi 圖示開啟，就是全螢幕播放。",
      homeAutoLock:"另外記得：iPad 設定 → 一般 → 自動鎖定 →「永不」，插著電放著，照片才會一直播。",
      homeDoneBtn:"知道了，開始播放", homeDontRemind:"不再提醒",
      versionTitle:"軟體版本", versionCurrent:"版本 v{v}", versionLatest:"已是最新版", versionUpdate:"有新版 v{v}：在 Container Manager 對專案按停止再建立即可更新，設定不會不見", versionCheckFailed:"暫時無法檢查新版",
      dateFormat:"{m}月{d}日 {w}",
      week:["星期日","星期一","星期二","星期三","星期四","星期五","星期六"]
    },
    "zh-CN": {
      appTitle:"电子相框", gearLabel:"设置在这里", deviceSettings:"这台设备的设置", deviceSettingsDesc:"每台 iPad 可以播不同照片；NAS 账号是全家共用的。改了会自动保存。", play:"▶ 开始播放", saving:"保存中…", savedAt:"✓ 已保存 {time}", saveRetry:"保存失败，点这里重试", retry:"再试一次", pickFirst:"先选至少一个人物或相册",fullscreen:"全屏", loading:"载入中…", startSetup:"开始设置",
      settingsTitle:"相框设置", language:"语言", adminPassword:"管理密码",
      connectNas:"连接 NAS", choosePhotos:"选照片", step1Title:"第 1 步：设置管理密码",
      step1Desc:"之后要改设置，就输入这个密码。请设置至少 8 个字，自己记得住就好。",
      pwPlaceholder:"至少 8 个字", next:"下一步", loginTitle:"输入管理密码",
      loginDesc:"输入你之前设置的管理密码，才能改设置。", login:"登录",
      step2Title:"第 2 步：连接 NAS",
      step2Desc:"输入 NAS 的地址和账号密码，照片会从 Synology Photos 来。密码只用来登录一次，不会存档。",
      nasUrl:"NAS 地址", nasUrlHint:"请用 http 开头（不是 https），例如 http://192.168.1.10:5000", nasUser:"NAS 账号", nasPassword:"NAS 密码", connectNext:"连接，下一步",
      wizardAccountNote:"家里有两个账号（例如你和家人各一个）没关系，先连一个，之后在「账号」分页再加。",
      tabSource:"播放来源", tabPlay:"播放方式", tabWeather:"天气地点", tabAccount:"账号",
      sourceLead:"点卡片选要播的照片，再点一次取消。可以选很多个。", people:"人物", albums:"相册",
      intervalTitle:"每张照片停多久？", sec10:"10 秒", sec30:"30 秒", min1:"1 分钟", min5:"5 分钟",
      intervalCustom:"或自己填秒数（5 到 3600）", fitTitle:"照片怎么显示？", fitContain:"完整显示",
      fitContainDesc:"整张都看得到，左右虚化填满", fitFill:"填满画面", fitFillDesc:"画面满版，上下可能被裁掉",
      shuffle:"随机播放", shuffleDesc:"开：乱序播；关：照顺序播", showClock:"显示时钟",
      showClockDesc:"画面左下角的时钟和日期", widthTitle:"照片大小", widthDesc:"老 iPad 选小一点比较不会死机。",
      w800:"800 最省力", w1024:"1024 mini 用", w1536:"1536 Air 用", w2048:"2048 新平板",
      night:"夜间模式", nightDesc:"晚上自动变暗，只留大时钟", nightStart:"几点开始变暗", nightEnd:"几点恢复正常",
      showWeather:"显示天气", showWeatherDesc:"画面左下角显示温度", currentPlace:"目前地点：",
      chooseCity:"选城市", cityNotFound:"找不到你的城市？",
      searchPlaceLabel:"输入地名搜索（英文较准，例如 Taoyuan、Tokyo）", searchPlace:"搜索地点",
      lat:"纬度（进阶，一般不用改）", lon:"经度（进阶，一般不用改）",
      connectedAccounts:"已连接的 NAS 账号", addAccountTitle:"再加一个账号",
      addAccountDesc:"家人也有自己的 Synology Photos 账号时，在这里加上，人物和相册就会一起出现。",
      passwordNote:"密码只用来登录一次，不会存档。", addAccount:"新增账号",
      emptySetup:"第一次使用，照着步骤设置就好：先设密码，再连接 NAS，最后选照片。",
      emptyNoAccount:"还没连接 NAS，点下面按钮开始设置。",
      emptyNoPhotos:"还没有选好要播的照片，点下面按钮选人物或相册。",
       photosUnit:"张",
      selectedCount:"已选 {n} 个（人物 {p}、相册 {a}）", selectedNone:"还没选，点下面的卡片选一个吧。",
      loadFailed:"载入失败，请确认 NAS 有开机，再重新开启设置。",
      noPeople:"还没有人物。请先在 Synology Photos 的「人物」相册里，把家人命名好，再回来这里。",
      noAlbums:"还没有相册。可以在 Synology Photos 建立相册，或改选「人物」。",
      midnight:"午夜 12 点", am:"上午 {h} 点", noon:"中午 12 点", pm:"下午 {h} 点",
      remove:"移除", noAccounts:"还没有账号。",
      confirmRemove:"确定要移除账号「{user}」吗？这个账号的照片就不会再播了。",
      removed:"账号已移除。", removeFailed:"移除失败，请再试一次。",
      connecting:"连接 NAS 中，请稍等…", connectFailed:"连接失败，请检查地址和账号密码。",
      setupFailed:"设置失败，请再试一次。", loginFailed:"登录失败。",
      enterPlace:"请先输入地名。", searching:"搜索中…", placeNotFound:"找不到这个地点，换个写法试试。",
      pickPhotoFirst:"还没选照片哦，先点一张卡片选人物或相册。",
      saveFailed:"保存失败，请再试一次。",
      homeStepLabel:"主屏幕", homeTitle:"最后一步：放到主屏幕",
      homeDesc:"直接在浏览器播，上面会有地址栏占画面。放到主屏幕后，从图标开启就是全屏播放。",
      homeIosTitle:"iPad / iPhone（Safari）",
      homeIos:"点分享按钮（方框向上箭头）→「添加到主屏幕」→「添加」。之后从主屏幕的 Muyi 图标开启，就没有地址栏，全屏播放。",
      homeAndroidTitle:"Android（Chrome）",
      homeAndroid:"点右上角菜单（⋮）→「添加到主屏幕」或「安装应用」。之后从主屏幕的 Muyi 图标开启，就是全屏播放。",
      homeAutoLock:"另外记得：iPad 设置 → 通用 → 自动锁定 →「永不」，插着电放着，照片才会一直播。",
      homeDoneBtn:"知道了，开始播放", homeDontRemind:"不再提醒",
      versionTitle:"软件版本", versionCurrent:"版本 v{v}", versionLatest:"已是最新版", versionUpdate:"有新版 v{v}：在 Container Manager 对项目按停止再建立即可更新，设置不会不见", versionCheckFailed:"暂时无法检查新版",
      dateFormat:"{m}月{d}日 {w}",
      week:["星期日","星期一","星期二","星期三","星期四","星期五","星期六"]
    },
    "en": {
      appTitle:"Photo Frame", gearLabel:"Settings are here", deviceSettings:"This device's settings", deviceSettingsDesc:"Each iPad can play different photos; NAS accounts are shared by the family. Changes save automatically.", play:"▶ Start playing", saving:"Saving…", savedAt:"✓ Saved {time}", saveRetry:"Save failed. Tap here to retry", retry:"Try again", pickFirst:"Pick at least one person or album first",fullscreen:"Fullscreen", loading:"Loading…", startSetup:"Start setup",
      settingsTitle:"Frame settings", language:"Language", adminPassword:"Admin password",
      connectNas:"Connect NAS", choosePhotos:"Choose photos", step1Title:"Step 1: Set an admin password",
      step1Desc:"You will enter this password to change settings later. Use at least 8 characters you can remember.",
      pwPlaceholder:"At least 8 characters", next:"Next", loginTitle:"Enter admin password",
      loginDesc:"Enter the admin password you set earlier to change settings.", login:"Log in",
      step2Title:"Step 2: Connect your NAS",
      step2Desc:"Enter your NAS address, account and password. Photos come from Synology Photos. The password is used once to log in and is never saved.",
      nasUrl:"NAS address", nasUrlHint:"Use http, not https, e.g. http://192.168.1.10:5000", nasUser:"NAS account", nasPassword:"NAS password", connectNext:"Connect, next",
      wizardAccountNote:"Two accounts at home (yours and a family member's) is fine. Connect one now and add the other later in the Account tab.",
      tabSource:"Photos", tabPlay:"Playback", tabWeather:"Weather", tabAccount:"Account",
      sourceLead:"Tap a card to choose what to play. Tap again to cancel. You can pick many.", people:"People", albums:"Albums",
      intervalTitle:"How long per photo?", sec10:"10 sec", sec30:"30 sec", min1:"1 min", min5:"5 min",
      intervalCustom:"Or type seconds (5 to 3600)", fitTitle:"How should photos fit?", fitContain:"Show whole photo",
      fitContainDesc:"See the whole photo, blurred sides", fitFill:"Fill the screen", fitFillDesc:"Full screen, top and bottom may be cropped",
      shuffle:"Shuffle", shuffleDesc:"On: random order. Off: in order", showClock:"Show clock",
      showClockDesc:"Clock and date at the bottom left", widthTitle:"Photo size", widthDesc:"Smaller is safer on an old iPad.",
      w800:"800 lightest", w1024:"1024 for mini", w1536:"1536 for Air", w2048:"2048 new tablet",
      night:"Night mode", nightDesc:"Dims at night, big clock only", nightStart:"Dim from", nightEnd:"Back to normal at",
      showWeather:"Show weather", showWeatherDesc:"Temperature at the bottom left", currentPlace:"Current place: ",
      chooseCity:"Choose a city", cityNotFound:"Can't find your city?",
      searchPlaceLabel:"Search a place name (e.g. Taoyuan, Tokyo)", searchPlace:"Search place",
      lat:"Latitude (advanced, usually leave it)", lon:"Longitude (advanced, usually leave it)",
      connectedAccounts:"Connected NAS accounts", addAccountTitle:"Add another account",
      addAccountDesc:"If a family member has their own Synology Photos account, add it here and their people and albums will appear too.",
      passwordNote:"The password is used once to log in and is never saved.", addAccount:"Add account",
      emptySetup:"First time here. Just follow the steps: set a password, connect the NAS, then choose photos.",
      emptyNoAccount:"NAS not connected yet. Tap the button below to set up.",
      emptyNoPhotos:"No photos chosen yet. Tap the button below to pick people or albums.",
       photosUnit:"photos",
      selectedCount:"{n} selected ({p} people, {a} albums)", selectedNone:"Nothing selected yet. Tap a card below.",
      loadFailed:"Loading failed. Make sure the NAS is on, then reopen settings.",
      noPeople:"No people yet. Name your family in the People album in Synology Photos first, then come back.",
      noAlbums:"No albums yet. Create one in Synology Photos, or choose People instead.",
      midnight:"12 midnight", am:"{h} AM", noon:"12 noon", pm:"{h} PM",
      remove:"Remove", noAccounts:"No accounts yet.",
      confirmRemove:"Remove account \"{user}\"? Its photos will stop playing.",
      removed:"Account removed.", removeFailed:"Remove failed. Please try again.",
      connecting:"Connecting to NAS, please wait…", connectFailed:"Connection failed. Check the address, account and password.",
      setupFailed:"Setup failed. Please try again.", loginFailed:"Login failed.",
      enterPlace:"Type a place name first.", searching:"Searching…", placeNotFound:"Place not found. Try another spelling.",
      pickPhotoFirst:"No photos chosen yet. Tap a card to pick people or albums first.",
      saveFailed:"Save failed. Please try again.",
      homeStepLabel:"Home screen", homeTitle:"Last step: Add to Home Screen",
      homeDesc:"Playing in the browser leaves the address bar on screen. Add it to the home screen and open it from the icon for full-screen playback.",
      homeIosTitle:"iPad / iPhone (Safari)",
      homeIos:"Tap the Share button (square with an up arrow) → \"Add to Home Screen\" → \"Add\". Then open it from the Muyi icon on the home screen: no address bar, full-screen playback.",
      homeAndroidTitle:"Android (Chrome)",
      homeAndroid:"Tap the menu at the top right (⋮) → \"Add to Home screen\" or \"Install app\". Then open it from the Muyi icon on the home screen for full-screen playback.",
      homeAutoLock:"Also remember: on the iPad, Settings → General → Auto-Lock → \"Never\", keep it plugged in, and photos will keep playing.",
      homeDoneBtn:"Got it, start playing", homeDontRemind:"Don't remind me again",
      versionTitle:"Software version", versionCurrent:"Version v{v}", versionLatest:"You are on the latest version", versionUpdate:"New version v{v} available: stop the project in Container Manager and create it again to update. Your settings are kept.", versionCheckFailed:"Could not check for updates right now",
      dateFormat:"{m}/{d} {w}",
      week:["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]
    },
    "ja": {
      appTitle:"フォトフレーム", gearLabel:"設定はこちら", deviceSettings:"この端末の設定", deviceSettingsDesc:"iPadごとに違う写真を再生できます。NASアカウントは家族共用です。変更は自動で保存されます。", play:"▶ 再生を開始", saving:"保存中…", savedAt:"✓ 保存しました {time}", saveRetry:"保存に失敗しました。ここをタップして再試行", retry:"もう一度試す", pickFirst:"まず人物かアルバムを1つ以上選んでください",fullscreen:"全画面", loading:"読み込み中…", startSetup:"設定をはじめる",
      settingsTitle:"フレーム設定", language:"言語", adminPassword:"管理パスワード",
      connectNas:"NASに接続", choosePhotos:"写真を選ぶ", step1Title:"ステップ1：管理パスワードを設定",
      step1Desc:"設定を変えるときにこのパスワードを入力します。覚えやすい8文字以上にしてください。",
      pwPlaceholder:"8文字以上", next:"次へ", loginTitle:"管理パスワードを入力",
      loginDesc:"前に設定した管理パスワードを入力すると設定を変えられます。", login:"ログイン",
      step2Title:"ステップ2：NASに接続",
      step2Desc:"NASのアドレスとアカウント、パスワードを入力してください。写真はSynology Photosから来ます。パスワードはログインに一度だけ使い、保存されません。",
      nasUrl:"NASアドレス", nasUrlHint:"https ではなく http を使ってください。例: http://192.168.1.10:5000", nasUser:"NASアカウント", nasPassword:"NASパスワード", connectNext:"接続して次へ",
      wizardAccountNote:"家族のアカウントが別にあっても大丈夫です。まず1つ接続して、あとで「アカウント」タブで追加できます。",
      tabSource:"再生元", tabPlay:"再生方法", tabWeather:"天気・場所", tabAccount:"アカウント",
      sourceLead:"カードをタップして再生する写真を選びます。もう一度タップで解除。たくさん選べます。", people:"人物", albums:"アルバム",
      intervalTitle:"1枚あたり何秒？", sec10:"10秒", sec30:"30秒", min1:"1分", min5:"5分",
      intervalCustom:"または秒数を入力（5〜3600）", fitTitle:"写真の表示方法", fitContain:"全体を表示",
      fitContainDesc:"写真全体が見えます。左右はぼかしで埋めます", fitFill:"画面いっぱい", fitFillDesc:"全画面表示。上下が切れることがあります",
      shuffle:"シャッフル再生", shuffleDesc:"オン：ランダム。オフ：順番どおり", showClock:"時計を表示",
      showClockDesc:"左下の時計と日付", widthTitle:"写真サイズ", widthDesc:"古いiPadは小さめが安全です。",
      w800:"800 軽い", w1024:"1024 mini用", w1536:"1536 Air用", w2048:"2048 新しいタブレット",
      night:"夜間モード", nightDesc:"夜は暗くなり、大きな時計だけ表示", nightStart:"暗くする時刻", nightEnd:"戻す時刻",
      showWeather:"天気を表示", showWeatherDesc:"左下に気温を表示", currentPlace:"現在の場所：",
      chooseCity:"都市を選ぶ", cityNotFound:"都市が見つからない？",
      searchPlaceLabel:"地名で検索（例：Taoyuan、Tokyo）", searchPlace:"場所を検索",
      lat:"緯度（上級者向け、通常はそのまま）", lon:"経度（上級者向け、通常はそのまま）",
      connectedAccounts:"接続済みのNASアカウント", addAccountTitle:"アカウントを追加",
      addAccountDesc:"家族にSynology Photosのアカウントがあれば、ここで追加すると人物とアルバムが一緒に表示されます。",
      passwordNote:"パスワードはログインに一度だけ使い、保存されません。", addAccount:"アカウントを追加",
      emptySetup:"はじめての使用です。手順どおりに、パスワード設定、NAS接続、写真選択をしてください。",
      emptyNoAccount:"NASにまだ接続していません。下のボタンをタップして設定してください。",
      emptyNoPhotos:"再生する写真がまだ選ばれていません。下のボタンで人物かアルバムを選んでください。",
       photosUnit:"枚",
      selectedCount:"{n}件選択中（人物{p}、アルバム{a}）", selectedNone:"まだ選ばれていません。下のカードをタップしてください。",
      loadFailed:"読み込みに失敗しました。NASの電源を確認して、設定を開き直してください。",
      noPeople:"人物がまだいません。Synology Photosの「人物」アルバムで家族に名前を付けてから戻ってきてください。",
      noAlbums:"アルバムがまだありません。Synology Photosで作るか、「人物」を選んでください。",
      midnight:"午前0時", am:"午前{h}時", noon:"正午12時", pm:"午後{h}時",
      remove:"削除", noAccounts:"アカウントはまだありません。",
      confirmRemove:"アカウント「{user}」を削除しますか？このアカウントの写真は再生されなくなります。",
      removed:"アカウントを削除しました。", removeFailed:"削除に失敗しました。もう一度試してください。",
      connecting:"NASに接続中です。お待ちください…", connectFailed:"接続に失敗しました。アドレスとアカウント、パスワードを確認してください。",
      setupFailed:"設定に失敗しました。もう一度試してください。", loginFailed:"ログインに失敗しました。",
      enterPlace:"まず地名を入力してください。", searching:"検索中…", placeNotFound:"場所が見つかりません。別の書き方を試してください。",
      pickPhotoFirst:"写真がまだ選ばれていません。まずカードをタップして人物かアルバムを選んでください。",
      saveFailed:"保存に失敗しました。もう一度試してください。",
      homeStepLabel:"ホーム画面", homeTitle:"最後のステップ：ホーム画面に追加",
      homeDesc:"ブラウザで再生するとアドレスバーが画面に残ります。ホーム画面に追加してアイコンから開くと全画面で再生できます。",
      homeIosTitle:"iPad / iPhone（Safari）",
      homeIos:"共有ボタン（四角に上向き矢印）→「ホーム画面に追加」→「追加」。以降はホーム画面の Muyi アイコンから開くと、アドレスバーなしで全画面再生できます。",
      homeAndroidTitle:"Android（Chrome）",
      homeAndroid:"右上のメニュー（⋮）→「ホーム画面に追加」または「アプリをインストール」。以降はホーム画面の Muyi アイコンから全画面で再生できます。",
      homeAutoLock:"あわせて、iPad の設定 → 一般 → 自動ロック →「しない」にして、電源につないだまま置いてください。写真が再生され続けます。",
      homeDoneBtn:"わかりました。再生を開始", homeDontRemind:"今後表示しない",
      versionTitle:"ソフトウェアバージョン", versionCurrent:"バージョン v{v}", versionLatest:"最新バージョンです", versionUpdate:"新しいバージョン v{v} があります。Container Manager でプロジェクトを停止して作成し直すと更新できます。設定は消えません。", versionCheckFailed:"現在アップデートを確認できません",
      dateFormat:"{m}月{d}日 {w}",
      week:["日曜日","月曜日","火曜日","水曜日","木曜日","金曜日","土曜日"]
    }
  };
  var LANGS = ["zh-TW", "zh-CN", "en", "ja"];
  function detectLang() {
    var saved = null;
    try { saved = window.localStorage.getItem("frameLang"); } catch (e) {}
    if (saved && I18N[saved]) return saved;
    var nav = (navigator.language || navigator.userLanguage || "").toLowerCase();
    if (nav.indexOf("ja") === 0) return "ja";
    if (nav.indexOf("zh") === 0) {
      if (nav.indexOf("cn") >= 0 || nav.indexOf("hans") >= 0 || nav.indexOf("sg") >= 0) return "zh-CN";
      return "zh-TW";
    }
    if (nav.indexOf("en") === 0) return "en";
    return "zh-TW";
  }
  var LANG = detectLang();
  function t(key, vars) {
    var s = (I18N[LANG] && I18N[LANG][key]) || I18N["zh-TW"][key] || key;
    if (vars) {
      for (var k in vars) {
        if (vars.hasOwnProperty(k)) s = s.split("{" + k + "}").join(vars[k]);
      }
    }
    return s;
  }
  function applyLanguage() {
    document.documentElement.lang = LANG;
    document.title = t("appTitle");
    var els = document.getElementsByTagName("*");
    var i, key;
    for (i = 0; i < els.length; i++) {
      key = els[i].getAttribute && els[i].getAttribute("data-i18n");
      if (key) els[i].textContent = t(key);
      key = els[i].getAttribute && els[i].getAttribute("data-i18n-ph");
      if (key) els[i].setAttribute("placeholder", t(key));
    }
    var btns = $("langBar") ? $("langBar").getElementsByTagName("button") : [];
    for (i = 0; i < btns.length; i++) {
      btns[i].className = "lang-btn" + (btns[i].getAttribute("data-lang") === LANG ? " active" : "");
    }
  }
  function setLanguage(lang) {
    if (!I18N[lang]) return;
    LANG = lang;
    try { window.localStorage.setItem("frameLang", lang); } catch (e) {}
    applyLanguage();
    buildStaticControls();
    tickClock();
    if (state && settings && draft) {
      renderStatus();
      renderVersion();
      renderAccounts();
      updateSelectedCount();
      syncPlayControls();
      syncWeatherControls();
      loadCards("/api/people", "peopleGrid", "people");
      if (albumsLoaded) loadCards("/api/albums", "albumGrid", "albums");
    } else {
      showEmpty();
    }
  }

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
  var loadFailedFlag = false;
  var emptyCause = "setup";
  var versionData = null;
  var versionRequested = false;

  /* ---------- playback: shuffle-bag, no repeats per cycle ---------- */
  function photoUrl(token) { return "/api/photo/" + token + "?w=" + settings.width; }

  function bagSig(photos) {
    var sorted = photos.slice(0).sort();
    var h = 5381;
    for (var i = 0; i < sorted.length; i++) {
      var t = sorted[i];
      for (var j = 0; j < t.length; j++) h = ((h << 5) + h + t.charCodeAt(j)) | 0;
    }
    return photos.length + ":" + h;
  }

  function shuffled(list, avoidFirst) {
    var out = list.slice(0);
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    if (out.length > 1 && avoidFirst && out[0] === avoidFirst) {
      var k = 1 + Math.floor(Math.random() * (out.length - 1));
      var t2 = out[0]; out[0] = out[k]; out[k] = t2;
    }
    return out;
  }

  function saveBag() {
    try {
      window.localStorage.setItem("frameBag-" + DEVICE, JSON.stringify({
        sig: currentSig, shuffle: !!settings.shuffle, order: bag, pos: index
      }));
    } catch (e) {}
  }

  function restoreBag() {
    try {
      var raw = window.localStorage.getItem("frameBag-" + DEVICE);
      if (!raw) return false;
      var saved = JSON.parse(raw);
      if (!saved || saved.sig !== currentSig ||
          !!saved.shuffle !== !!settings.shuffle ||
          !saved.order || saved.order.length !== playlist.length) return false;
      bag = saved.order;
      index = Math.max(-1, Math.min(saved.pos, bag.length - 1));
      return true;
    } catch (e) { return false; }
  }

  var bag = [];
  var currentSig = "";

  function newBag(avoidFirst) {
    bag = settings.shuffle ? shuffled(playlist, avoidFirst) : playlist.slice(0);
    index = -1;
  }

  function reportPlayed(token) {
    if (!token) return;
    xhr("POST", "/api/photo-played", { token: token }, function () {});
  }

  function showNext() {
    if (!playlist.length) return;
    var previous = index >= 0 ? bag[index] : null;
    index++;
    if (index >= bag.length) newBag(previous), index = 0;
    var token = bag[index];
    var img = $("photo");
    var url = photoUrl(token);
    img.style.opacity = "0";
    window.setTimeout(function () {
      img.removeAttribute("src");
      img.src = url;
      img.style.opacity = "1";
      $("blur").style.backgroundImage = settings.fit === "contain" ? "url(" + url + ")" : "none";
      preloadNext();
      if (previous && previous !== token) reportPlayed(previous);
      saveBag();
    }, 350);
    window.clearTimeout(timer);
    timer = window.setTimeout(showNext, settings.interval * 1000);
  }

  /* Rolling buffer pool: keep the next few photos pre-cached on the
     server while played ones are deleted, so cache size stays roughly
     constant. Fetched strictly one at a time (mini-safe). */
  var PREFETCH_AHEAD = 5;
  var prefetchGen = 0;

  function upcomingTokens() {
    var out = [];
    for (var i = index + 1; i < bag.length && out.length < PREFETCH_AHEAD; i++) {
      out.push(bag[i]);
    }
    return out;
  }

  function preloadNext() {
    var queue = upcomingTokens();
    var gen = ++prefetchGen;
    function step() {
      if (gen !== prefetchGen || !queue.length) return;
      preloader = new Image();
      preloader.onload = step;
      preloader.onerror = step;
      preloader.src = photoUrl(queue.shift());
    }
    step();
  }

  function loadPlaylist() {
    xhr("GET", "/api/playlist?device=" + DEVICE, null, function (status, data) {
      if (status === 200 && data && data.photos && data.photos.length) {
        loadFailedFlag = false;
        playlist = data.photos;
        currentSig = bagSig(playlist);
        failures = 0;
        if (!restoreBag()) newBag(null);
        $("empty").style.display = "none";
        showNext();
      } else {
        if (status !== 200) loadFailedFlag = true;
        playlist = [];
        bag = [];
        showEmpty();
        window.setTimeout(loadPlaylist, 60000);
      }
    });
  }

  function showEmpty() {
    $("empty").style.display = "block";
    if (!state || loadFailedFlag) {
      emptyCause = "retry";
      $("emptyText").innerHTML = t("loadFailed");
      $("emptyBtn").innerHTML = t("retry");
    } else if (state.setup_needed) {
      emptyCause = "setup";
      $("emptyText").innerHTML = t("emptySetup");
      $("emptyBtn").innerHTML = t("startSetup");
    } else if (!state.accounts.length) {
      emptyCause = "account";
      $("emptyText").innerHTML = t("emptyNoAccount");
      $("emptyBtn").innerHTML = t("connectNas");
    } else {
      emptyCause = "photos";
      $("emptyText").innerHTML = t("emptyNoPhotos");
      $("emptyBtn").innerHTML = t("choosePhotos");
    }
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function tickClock() {
    var now = new Date();
    $("clock").innerHTML = pad(now.getHours()) + ":" + pad(now.getMinutes());
    $("date").innerHTML = t("dateFormat", { m: now.getMonth() + 1, d: now.getDate(), w: I18N[LANG].week[now.getDay()] });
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

  /* ---------- add-to-home-screen guidance ---------- */
  function isStandalone() {
    try {
      if (window.navigator && window.navigator.standalone) return true;
    } catch (e) {}
    try {
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
    } catch (e2) {}
    return false;
  }
  function homeHintDone() {
    try { return window.localStorage.getItem("frameHomeHintDone") === "1"; } catch (e) { return false; }
  }
  function shouldShowHomeHint() { return !isStandalone() && !homeHintDone(); }
  function orderHomeBoxes() {
    var ua = navigator.userAgent || "";
    var isAndroid = /Android/i.test(ua);
    var first = $(isAndroid ? "homeAndroidBox" : "homeIosBox");
    var parent = first.parentNode;
    parent.insertBefore(first, parent.firstChild);
    $("homeIosBox").className = "home-platform" + (isAndroid ? "" : " current");
    $("homeAndroidBox").className = "home-platform" + (isAndroid ? " current" : "");
  }
  function showHomeHint() {
    orderHomeBoxes();
    $("homeHint").style.display = "block";
    $("homeHint").scrollTop = 0;
  }
  function dismissHomeHint() {
    if ($("homeDontRemind").checked) {
      try { window.localStorage.setItem("frameHomeHintDone", "1"); } catch (e) {}
    }
    $("homeHint").style.display = "none";
    closePanel();
  }

  /* ---------- panel flow ---------- */
  function msg(text) { $("msg").innerHTML = text || ""; }
  function wizardMsg(text) { $("wizardMsg").innerHTML = text || ""; }

  /* Auto-save: every change debounce-saves; no save button to forget.
     One timer, one request at a time — negligible load on old iPads. */
  var saveTimer = null;
  var saving = false;
  var saveQueued = false;
  var unsaved = false;
  var playlistDirty = false;
  var statusKind = "";      // "", "saving", "saved", "failed", "note"
  var statusTime = "";
  var statusNote = "";
  var playAfterSave = false;

  function renderStatus() {
    var el = $("msg");
    if (!el) return;
    if (statusKind === "saving") el.innerHTML = t("saving");
    else if (statusKind === "saved") el.innerHTML = t("savedAt", { time: statusTime });
    else if (statusKind === "failed") el.innerHTML = t("saveRetry");
    else if (statusKind === "note") el.innerHTML = statusNote;
    else el.innerHTML = "";
    syncPlayBtn();
  }
  function setStatus(kind, note) {
    statusKind = kind;
    statusNote = note || "";
    renderStatus();
  }
  function syncPlayBtn() {
    var btn = $("playBtn");
    if (!btn || !draft) return;
    var hasSource = draft.people.length + draft.albums.length > 0;
    btn.disabled = !hasSource;
    if (!hasSource && statusKind !== "saving" && statusKind !== "failed") {
      $("msg").innerHTML = t("pickFirst");
    }
  }
  function markDirty(needsPlaylist) {
    unsaved = true;
    if (needsPlaylist) playlistDirty = true;
    setStatus("saving");
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flushSave, 800);
  }
  function flushSave() {
    window.clearTimeout(saveTimer);
    saveTimer = null;
    if (saving) { saveQueued = true; return; }
    if (!unsaved || !draft) { afterSave(); return; }
    saving = true;
    setStatus("saving");
    xhr("POST", "/api/settings", { device: DEVICE, settings: draft }, function (status, data) {
      saving = false;
      if (status === 200 && data) {
        settings = data.settings;
        unsaved = false;
        var now = new Date();
        statusTime = pad(now.getHours()) + ":" + pad(now.getMinutes());
        setStatus("saved");
        $("photo").className = settings.fit;
        tickClock();
        loadWeather();
        if (playlistDirty) { playlistDirty = false; loadPlaylist(); }
      } else {
        setStatus("failed");
      }
      if (saveQueued) { saveQueued = false; flushSave(); return; }
      afterSave();
    });
  }
  function afterSave() {
    if (!playAfterSave) return;
    playAfterSave = false;
    if (statusKind === "failed") return;  // stay, status shows retry
    if (shouldShowHomeHint()) showHomeHint();
    else closePanel();
  }


  /* ---------- software version / update notice (check once per open) ---------- */
  function renderVersion() {
    var line = $("versionLine"), notice = $("versionNotice");
    if (!line || !notice) return;
    if (!versionData) { line.textContent = t("loading"); show(notice, false); return; }
    if (!versionData.current || versionData.current === "?") {
      line.textContent = t("versionCheckFailed"); show(notice, false); return;
    }
    line.textContent = t("versionCurrent", { v: versionData.current }) +
      (versionData.error ? "" : (versionData.update_available ? "" : "（" + t("versionLatest") + "）"));
    if (versionData.update_available && versionData.latest) {
      notice.textContent = t("versionUpdate", { v: versionData.latest });
      show(notice, true);
    } else if (versionData.error) {
      notice.textContent = t("versionCheckFailed");
      show(notice, true);
    } else {
      show(notice, false);
    }
  }
  function loadVersion() {
    if (versionRequested) { renderVersion(); return; }
    versionRequested = true;
    renderVersion();
    xhr("GET", "/api/version", null, function (status, data) {
      if (status === 200 && data) versionData = data;
      else versionData = { current: "?", latest: null, update_available: false, error: true };
      renderVersion();
    });
  }

  function openPanel() {
    versionRequested = false;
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
      if (!unsaved) settings = data.settings;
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
    if (!unsaved || !draft) draft = cloneSettings(settings);
    albumsLoaded = false;
    $("dsmUrl").value = state.dsm_url || "";
    renderAccounts();
    syncPlayControls();
    syncWeatherControls();
    switchTab(currentTab);
    loadCards("/api/people", "peopleGrid", "people");
    loadVersion();
    updateSelectedCount();
    renderStatus();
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
      ? t("selectedCount", { n: n, p: draft.people.length, a: draft.albums.length })
      : t("selectedNone");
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
    grid.innerHTML = '<p class="empty-note">' + t("loading") + '</p>';
    xhr("GET", url, null, function (status, data) {
      if (status !== 200 || !data) {
        grid.innerHTML = '<p class="err">' + t("loadFailed") + '</p>';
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
            '<div class="card-sub">' + escapeHtml(acct.account) + " · " + item.count + " " + t("photosUnit") + "</div>" +
            "</div></div></div>";
        }
      }
      if (!any && !html) {
        html = '<p class="empty-note">' + t(kind === "people" ? "noPeople" : "noAlbums") + "</p>";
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
          markDirty(true);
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
    if (h === 0) return t("midnight");
    if (h < 12) return t("am", { h: h });
    if (h === 12) return t("noon");
    return t("pm", { h: h - 12 });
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
        escapeHtml(state.accounts[i]) + '">' + t("remove") + '</button></div>';
    }
    $("accountList").innerHTML = html || '<p class="empty-note">' + t("noAccounts") + '</p>';
    var btns = $("accountList").getElementsByTagName("button");
    for (var j = 0; j < btns.length; j++) {
      (function (btn) {
        btn.onclick = function () {
          var user = btn.getAttribute("data-user");
          if (!window.confirm(t("confirmRemove", { user: user }))) return;
          xhr("POST", "/api/accounts/remove", { user: user }, function (status) {
            if (status === 200) { setStatus("note", t("removed")); refreshPanel(); }
            else setStatus("note", t("removeFailed"));
          });
        };
      })(btns[j]);
    }
  }

  function addAccount(urlId, userId, pwId, report) {
    report(t("connecting"));
    xhr("POST", "/api/accounts", {
      dsm_url: $(urlId).value, user: $(userId).value, password: $(pwId).value
    }, function (status, data) {
      $(pwId).value = "";
      if (status === 200) {
        report("");
        refreshPanel();
      } else {
        report((data && data.error) || t("connectFailed"));
      }
    });
  }

  /* ---------- wiring ---------- */
  function bindChips(boxId, apply, needsPlaylist) {
    var btns = $(boxId).getElementsByTagName("button");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.onclick = function () {
          apply(parseInt(btn.getAttribute("data-v"), 10));
          markDirty(needsPlaylist);
        };
      })(btns[i]);
    }
  }

  function buildStaticControls() {
    var keepStart = $("nightStart").value;
    var keepEnd = $("nightEnd").value;
    var html = "";
    var i;
    for (i = 0; i < 24; i++) html += '<option value="' + i + '">' + hourLabel(i) + "</option>";
    $("nightStart").innerHTML = html;
    $("nightEnd").innerHTML = html;
    if (keepStart !== "") $("nightStart").value = keepStart;
    if (keepEnd !== "") $("nightEnd").value = keepEnd;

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
    $("homeDoneBtn").onclick = dismissHomeHint;
    var langBtns = $("langBar").getElementsByTagName("button");
    for (var li = 0; li < langBtns.length; li++) {
      (function (btn) {
        btn.onclick = function () { setLanguage(btn.getAttribute("data-lang")); };
      })(langBtns[li]);
    }
    $("gearBtn").onclick = function () { openPanel(); };
    $("msg").onclick = function () {
      if (statusKind === "failed") flushSave();
    };
    $("emptyBtn").onclick = function () {
      if (emptyCause === "retry") {
        loadFailedFlag = false;
        xhr("GET", "/api/state?device=" + DEVICE, null, function (status, data) {
          if (status === 200 && data) { state = data; if (!unsaved) settings = data.settings; }
          loadPlaylist();
        });
      } else {
        if (emptyCause === "photos") currentTab = "source";
        openPanel();
      }
    };

    $("setupBtn").onclick = function () {
      xhr("POST", "/api/setup", { password: $("setupPw").value }, function (status, data) {
        if (status === 200) { $("setupPw").value = ""; wizardMsg(""); refreshPanel(); }
        else wizardMsg((data && data.error) || t("setupFailed"));
      });
    };
    $("loginBtn").onclick = function () {
      xhr("POST", "/api/login", { password: $("loginPw").value }, function (status, data) {
        if (status === 200) { $("loginPw").value = ""; wizardMsg(""); refreshPanel(); }
        else wizardMsg((data && data.error) || t("loginFailed"));
      });
    };
    $("wAddAccountBtn").onclick = function () {
      addAccount("wDsmUrl", "wDsmUser", "wDsmPw", wizardMsg);
    };
    $("addAccountBtn").onclick = function () {
      addAccount("dsmUrl", "dsmUser", "dsmPw", function (text) { setStatus("note", text); });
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
    }, true);
    $("fitContain").onclick = function () { draft.fit = "contain"; syncPlayControls(); markDirty(); };
    $("fitFill").onclick = function () { draft.fit = "fill"; syncPlayControls(); markDirty(); };
    $("shuffle").onclick = function () { draft.shuffle = $("shuffle").checked; markDirty(true); };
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
      if (!q) { setStatus("note", t("enterPlace")); return; }
      $("placeResults").innerHTML = '<p class="empty-note">' + t("searching") + '</p>';
      xhr("GET", "/api/geocode?q=" + encodeURIComponent(q), null, function (status, data) {
        if (status !== 200 || !data || !data.results.length) {
          $("placeResults").innerHTML = '<p class="err">' + t("placeNotFound") + '</p>';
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

    $("playBtn").onclick = function () {
      if (!draft.people.length && !draft.albums.length) return;
      playAfterSave = true;
      flushSave();
    };

    $("photo").onerror = function () {
      failures++;
      if (failures < 20 && playlist.length) window.setTimeout(showNext, 800);
    };
  }

  function init() {
    applyLanguage();
    buildStaticControls();
    bind();
    xhr("GET", "/api/state?device=" + DEVICE, null, function (status, data) {
      if (status === 200 && data) {
        state = data;
        settings = data.settings;
        $("photo").className = settings.fit;
      } else {
        loadFailedFlag = true;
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
    var gearSeen = false;
    try { gearSeen = window.localStorage.getItem("frameGearHint") === "1"; } catch (e) {}
    if (!gearSeen) {
      show($("gearLabel"), true);
      window.setTimeout(function () {
        show($("gearLabel"), false);
        try { window.localStorage.setItem("frameGearHint", "1"); } catch (e2) {}
      }, 5000);
    }
  }
  init();

  // Fullscreen button (newer iPad/Android); old Safari hides it.
  (function () {
    var btn = document.getElementById("fsBtn");
    if (!btn) return;
    var el = document.documentElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    var standalone = (window.navigator && window.navigator.standalone) ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (!req || standalone) { btn.className = "hidden"; return; }
    function syncFsBtn() {
      var fs = document.fullscreenElement || document.webkitFullscreenElement;
      btn.className = fs ? "hidden" : "";
    }
    btn.className = "";
    btn.onclick = function () {
      try { req.call(el); } catch (err) {}
      window.setTimeout(syncFsBtn, 300);
    };
    if (document.addEventListener) {
      document.addEventListener("fullscreenchange", syncFsBtn, false);
      document.addEventListener("webkitfullscreenchange", syncFsBtn, false);
    }
  })();
})();
