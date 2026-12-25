# Leonard Lai 賴泰元｜個人網站

Leonard 的個人網站，託管於自己的 GitHub 帳號。

- 網站：https://laitaiyuan.github.io/
- 工具小舖：https://laitaiyuan.github.io/tools/
- 我的人生最後一哩路：https://laitaiyuan.github.io/last-mile/
- LAI CITY（開放世界遊戲）：https://laitaiyuan.github.io/city/
- 原始碼：https://github.com/LaiTaiYuan/laitaiyuan.github.io

獅子環遊世界：網站有 13 種語言，每種語言是一座城市，同一隻獅子換上當地的服裝、天色與畫風。首頁是一個可以飛進去的 3D 空間：獅子工作桌、和 eGroupAI 團隊一起做的五個上線產品、軟體工程、AI 應用、音樂創作、實作經歷與 AWS 認證，頁面上的元素大多可以轉、可以點；`/card/` 是電子名片；`/tools/` 保留完整的漫畫工具小舖；`/last-mile/` 是「我的人生最後一哩路」：把身邊遇到的人、事、物都寫成歌的夢想；`/city/` 是 3D 開放世界遊戲「LAI CITY」：跟著獅子過 14 關，每一關是一件賴泰元做過的事。此 repo 獨立部署，與工作日誌的 Vercel 專案沒有連動。

## 開發

```sh
npm ci
npm run dev
```

```sh
npm run lint
npm test
npm run build
npm run preview
```

此 repo 只包含公開網站所需的原始碼、資料與圖片，不依賴其他網站或組織 repo。採 React、TypeScript 與 Vite，建置產物位於 `dist/`。

## 個人內容與 SEO

- `src/Home.tsx`：首頁內容與互動；`src/portfolio.css`：首頁版面與動態；`src/night.css`：首頁與名片頁共用的夜空、夜間配色、厚板面板與立體按鍵。
- `src/data/works.ts`：首頁五個產品的名稱、網址、文案與代表色；換文案改這裡，截圖在 `public/images/works/<id>-{768,1280}.webp`（1280×800 與 768×480）。
- `src/Universe.tsx`、`src/universe.css`：首頁的 3D 空間與作品區；`Exhibit` 把頁面上的一塊變成可以轉、可以點的 3D 展品，裡面放的是平面後備。需要的程式在首次繪製後才載入：
  - `src/universeWorld.ts`：畫布、鏡頭、捲動、拖曳與點擊、效能調節；檔頭寫了整個做法。
  - `src/worldKit.ts`：共用的亮漆材質、造型工具與展品介面（`Model`）；`src/sky.ts`：星空。
  - `src/studioModel.ts`：獅子工作桌；`src/galleryModels.ts`：產品螢幕、旁邊的小物與 LAI 字母；`src/exhibitModels.ts`：獎章、機器人、程式視窗、AI 核心星、音符、台灣地圖、標誌、等化器；`src/storyCloud.ts`：故事光點。
  - `src/streetModel.ts`：工具街的四間店與動物店長；`src/streetShaders.ts` 是毛、眼睛與燈光的 shader，`src/streetParts.ts` 讀取 `src/street/` 裡烘好的模型與貼圖（由 `scripts/street/` 產生，做法見 `docs/toolbox-art.md`）。
  - `src/synth.ts`：小遊戲與 3D 物件共用的 Web Audio 音色。
- `src/worlds/`、`src/themes/`、`src/palette.css`：每種語言的 3D 世界與頁面主題，做法見 `DESIGN.md` 的「獅子環遊世界」；圖片在 `public/images/world/`，由 `scripts/worlds/shoot.mjs` 拍下來。
- `src/World.tsx`、`src/travel.ts`、`src/travel.css`：首頁的明信片牆、「環遊世界護照」語言選單與換城市的轉場；城市名與歡迎詞在 `src/data/places.ts`。
- `src/access.css`、`src/still.ts`、`src/MotionToggle.tsx`：暫停動態效果的按鈕，以及不必拖曳就能轉動 3D 物件的按鈕。
- `src/Card3D.tsx`、`src/card3d.css`：3D 名片，首頁聯繫區與名片頁共用。
- `scripts/build-taiwan-hexes.mjs`：把台灣輪廓轉成 3D 地圖的六角柱（`src/data/taiwanHexes.json`），用法寫在檔頭。
- `src/motion.ts`：各頁共用的動態 hooks（捲動揭示、指標視差、捲動進度後備、導覽定位、3D 傾斜）。
- `src/storyDots.ts`：故事區的捲動章節 hook，以及不支援 3D 時的 canvas 網點版（字形取樣成六角網屏、彈簧物理、游標撥開、點擊衝擊波、離開畫面即暫停）。
- `src/stackGame.ts`：首頁「Full Stack 疊疊樂」小遊戲的等角 canvas 引擎、音效與狀態 hook；每層標籤與稱號在 `src/Home.tsx`。
- `src/lionMind.ts`：首頁獅子看哪裡、怎麼動（眼睛先看、頭再跟上，閒置時自己張望與跟著音樂點頭），3D 版與平面版共用；`src/lionHead.ts`：對白 hook，以及不支援 3D 時把底圖頭部當橡皮膜變形的平面版。台詞與笑話在 `src/data/lionQuips.ts`。
- `public/brand/`：品牌標誌原檔——`lai-logo.svg`（主標誌，淺色背景）、`lai-logo-reversed.svg`（反白版，深色背景）、`lai-app-icon.svg`（App 圖示 512×512）。`src/BrandLogo.tsx`（頁首徽章）直接引用原檔；3D 標誌與首頁「品牌標誌故事」（`src/BrandMark.tsx`）用 `src/data/brandMark.ts` 的同一組座標拆開各部件，標誌改版時以原檔為準更新。
- `scripts/build-brand-icons.py`：由 App 圖示產生 `public/favicon.svg`、`favicon.ico`（16／32／48）、`favicon-16.png`、`favicon-32.png`、`apple-touch-icon.png`（180，方形滿版，讓 iOS 自己裁圓角），以及 `site.webmanifest` 用的 `icon-192.png`、`icon-512.png`；需要 Pillow 與 Playwright。工具頁保留自己的 `tools-favicon.svg`。
- `scripts/build-lion-scene.py`、`scripts/build-images.py`：由原始插畫與照片產生首頁獅子場景圖層與 WebP／AVIF 響應式圖片，見 `docs/lion-art.md`。
- `last-mile/index.html`、`src/LastMile.tsx`、`src/lastMile.css`：「我的人生最後一哩路」頁，一部用歌寫成的人生電影；`src/mileWorld.ts` 是 3D 版（鏡頭、倒影、點擊與拖曳、效能調節），`src/mileScenery.ts` 是天空、湖、山林、燈與公路，`src/mileModels.ts` 是音符、水晶休止符、唱片與引路的光；`src/mileRoad.ts` 是捲動場景、手勢與 Web Audio 鈴聲，以及不支援 3D 時的 2D canvas 公路，`src/MileGlyph.tsx` 以同一組形狀畫出音符與休止符（首頁音樂區的入口也用它）。
- `city/index.html`、`src/City.tsx`、`src/city.css`：「LAI CITY」頁。頁面本身是文字與圖片；按下開始才下載遊戲（`src/CityGame.tsx`：畫面上的按鈕、地圖、選單與鍵盤）。每一關的名稱、台詞與介紹在 `src/data/city.ts`。遊戲在 `src/city/`：
  - `missions.ts` 是 14 關的流程，`eggs.ts` 是 43 個彩蛋；`world.ts` 是鏡頭、走路、開車、滑翔、碰撞與每一格怎麼畫；`plan.ts` 是街道、地標與紅綠燈的時間。
  - `pace.ts` 讓畫面順：開場前量這台機器畫一格要多久，選出來得及的細緻度；玩的時候繼續看，有餘力就試更細的，跑得順的記住下次用。`bench.ts` 讓蓋城市的準備工作提早在背景開始。
  - 光線與材質：`skins.ts` 是所有材質與算光的方法（會被演員與景物共用，所以著色器很少），`grain.ts` 是柏油、磁磚、鐵皮近看的紋理，`floor.ts` 是地面哪裡被燈照亮、哪裡曬不到，`shadows.ts` 是影子，`patches.ts` 是腳下與車底的陰影、車燈，`glow.ts` 是光暈與夕陽的光芒，`sky.ts` 是六個時刻的天空，`rain.ts` 是午後雷陣雨。
  - 城市：`town.ts` 把整座城市擺好；`homes.ts`、`facades.ts`、`irons.ts` 是街屋、窗戶後面的房間與鐵窗，`signs.ts` 是招牌，`streets.ts` 是紅綠燈、路名牌、電線與標線，`squares.ts` 是 13 個關卡廣場，`temple.ts`、`oldstreet.ts`、`market.ts`、`farm.ts`、`coast.ts`、`tower.ts` 是廟埕、老街、夜市、三合院與稻田、海岸與山邊、竹節塔；`land.ts`、`grass.ts`、`greens.ts`、`leaves.ts` 是地面、草、樹與葉子；`steam.ts` 是熱氣與香煙；`kit.ts` 是大家共用的小零件。
  - 角色與車：`cast.ts` 是獅子與路人的骨架和動作，`mane.ts` 是鬃毛；`crowd.ts` 把路人一次畫完，`folk.ts` 決定誰在哪裡做什麼；`cars.ts`、`wagons.ts` 是車子、公車與發財車，`traffic.ts` 是車流，`chauffeur.ts` 是「自動前往」怎麼開車。`sound.ts` 是音效與電台，全部用 Web Audio 合成。
  - 用程式做出來的檔案（套件在 `scripts/city/requirements.txt`）：`cast.bin`、`fleet.bin` 是獅子、路人與車子的模型，由 `scripts/city/build.py` 用數學式做出來，`pack.ts` 讀取；重做之後要接著跑 `node scripts/city/plainer.mjs`，它把三角形排成顯示卡喜歡的順序，並加上遠看用的三種精簡版。`clouds.webp` 是雲（`clouds.py`），`rooms.webp` 是 28 間室內（`rooms.py`）。`scripts/city/stage.html` 可以單獨看一個模型。
  - 檢查（都要先開 `npm run dev`，用法在各檔檔頭）：
    - `scripts/city/play.mjs` 從頭玩到尾，看每一關過不過得了；`eggs.mjs` 一個一個去找彩蛋；`access.mjs` 只用鍵盤、不限時間玩一遍，並檢查念給螢幕報讀軟體的字；`hud.mjs` 量 13 種語言、11 種螢幕大小時畫面上的東西有沒有互相遮住（`SPACED=1` 量訪客自己加大行距與字距的時候）。
    - `scripts/city/measure.mjs` 改了著色器、光暈或模型就要跑：`sums` 用跟真的顯示卡一樣嚴格的算法看會不會變黑，`ghosts` 把同一刻畫兩次看有沒有殘影，`traffic` 看車子有沒有開進別台車裡，`late` 看玩到一半還有沒有在準備材料，`again` 進出城市六次看記憶體有沒有還回來，`entry` 看進城的時間花在哪裡。有顯示卡的電腦再跑 `live all`（自己玩過 14 關，量每一格準不準時）與 `parts`（顯示卡的時間花在哪裡）。
    - `scripts/city/shoot.mjs` 拍海報、分享圖與每關的圖片到 `public/images/city/`，改了造型、街景或光線要重拍；`OUT=<資料夾> … shoot.mjs starts` 拍每一關剛開始的畫面，看招牌有沒有被切掉、要做的事看不看得到。
    - 100 分的評分表與每次量到的數字在 `docs/verification.md`。
- `src/data/lastMile.ts`：這一哩路上的每一站。寫好一首新歌時，把那一站的 `songs` 改成首數，休止符就會變成音符、首頁與片尾名單的數字一起更新；每站的 `story` 可以直接改成自己的話。
- `src/Islands.tsx`、`src/islands.css`：首頁「LAI 群島」區塊（舞台、島嶼導覽、平面地圖後備）；`src/islandWorld.ts` 是 three.js 的群島世界（島形取自品牌標誌、擺放、動物路線、鏡頭、近看與晨昏），`src/islandLand.ts` 是地形、海岸、地面貼圖與黏土質感的材質，`src/islandFlora.ts` 是樹、花、礁石與貝殼，`src/islandModels.ts` 是地標與動物模型，`src/islandProps.ts` 是圍籬、長椅、帳篷等擺設，`src/islandVillagers.ts` 是用兩隻腳走路的島民，`src/IslandPhone.tsx` 與 `src/data/islandPhone.ts` 是「島民機」的貼文、諧音梗與測驗（只在繁體中文頁面，按了才下載），`src/islandWalk.ts` 讓小獅子導遊繞過樹與房子找路，`src/fullStage.ts` 讓舞台佔滿整個螢幕（不隨 chunk 延後載入），其餘都只在區塊接近畫面時以獨立 chunk 載入；島、地標與說明文字在 `src/data/islands.ts`，地標連到網站上對應的作品或頁面；點地標、抱動物與彩蛋的對白在 `src/data/islandPlay.ts`。
- `card/index.html`、`src/Card.tsx`、`src/card.css`：電子名片頁（`/card/`），打開 LynkYou 電子名片、一鍵存進通訊錄（官方 vCard）、LINE、LinkedIn、分享與 QR code。名片文字與連結在 `src/data/profile.ts` 的 `businessCard`。
- `scripts/build-card-qr.mjs`：把 LynkYou 電子名片網址轉成 QR code 的 SVG 路徑，寫進 `src/data/cardQr.ts`（`node scripts/build-card-qr.mjs`，需要開發依賴 `qrcode`）；網址改了再跑一次。
- `src/data/profile.ts`：姓名、平台連結、音樂作品與名片資料。
- `docs/content-sources.md`：公開事實來源、角色歸屬、本人提供的照片與插畫出處。
- `src/entry-server.tsx` 與 `scripts/prerender.mjs`：建置時產生各頁完整 HTML 與 JSON-LD，瀏覽器再 hydrate；停用 JavaScript 仍可閱讀及使用連結。
- `index.html`、`tools/index.html`、`last-mile/index.html`、`city/index.html`、`card/index.html`：各自的 title、description、canonical、Open Graph 與社群分享資訊。
- `public/robots.txt`、`public/og-image.png`、`public/og-card.png`：爬蟲入口與分享圖片；網站地圖 `sitemap.xml` 由 `scripts/prerender.mjs` 在建置時產生，含各語言對應網址與圖片。分享圖片的原稿是 `scripts/social-card.html`（首頁）與 `scripts/social-card-card.html`（名片頁，直接引用網站的名片 CSS），以 1200×630 截圖產生。
- `scripts/check-site.mjs`：建置後檢查可索引性、身分與內容、結構化資料和公開檔案範圍。
- `DESIGN.md`：視覺規則、元件行為與來源映射；tokens 以 `src/toolbox.css` 為唯一實際來源。

SEO 提供搜尋引擎所需的基礎內容與標記，不代表已被收錄或保證排名。Search Console 可由網站擁有人另行驗證及提交 sitemap。

搜尋身分以「賴泰元」為主：兩頁的 title、description、og:site_name 與 JSON-LD `WebSite.name` 都以賴泰元開頭，人物 JSON-LD 的 `name` 為賴泰元，Leonard Lai／LeonardLai／Lai Tai-Yuan 列於 `alternateName`；首頁 `<link rel="me">` 與 `sameAs` 指向本人 GitHub、LinkedIn、YouTube 與 Spotify，工具頁以「賴泰元 Leonard Lai 的個人首頁」文字連回首頁並附 BreadcrumbList。`scripts/check-site.mjs` 會確認上述名稱訊號存在。人物 JSON-LD 以固定 `#person` 連結官方帳號、報導、AWS 資格及有署名的音樂作品。AIEC 送測以實務能力呈現；個人價值、參與角色與資訊來源同時可在 HTML 閱讀。依 [Google 的 AI 搜尋指引](https://developers.google.com/search/docs/appearance/ai-features)，維持可爬取、可索引、有文字內容且與結構化資料一致的網站；不把特殊 AI 檔案或標記當成收錄保證。

`profile.updatedAt` 與 `scripts/i18n-keys.mjs` 裡各頁的 `updated`（sitemap 的 `lastmod`）只在個人內容實際更新時調整，不隨每日工具同步排程刷新。所有權驗證與索引成效需在 Search Console／Bing Webmaster Tools 另行確認。流量以不設 cookie 的 GoatCounter 計數，見 `src/analytics.ts`。新站要盡快出現在「賴泰元」的搜尋結果，最有效的是在 [Search Console](https://search.google.com/search-console) 以 HTML 標記驗證 `https://laitaiyuan.github.io/`（把 `google-site-verification` meta 加進 `index.html` 的 `<head>`）、提交 `sitemap.xml`，並對首頁與 `/tools/` 使用「網址檢查 → 要求建立索引」；同時在 GitHub 個人檔案、LinkedIn 與 YouTube 頻道說明放上網址，讓爬蟲從已收錄的頁面連過來。

## 多語系

網站有 13 種語言：繁體中文（預設，網址在根目錄）、英文、日文、韓文、法文、德文、西班牙文、葡萄牙文、俄文、阿拉伯文（由右到左）、越南文、泰文、印尼文。每一頁在每種語言都有自己的靜態網址，例如 `/en/tools/`，並以 hreflang 與 sitemap 互相對應。

- 自動切換：第一次打開繁體中文網址時，依瀏覽器語言轉到對應的頁面，沒有對應語言時轉到英文；在語言選單選過之後以選擇為準（記在 localStorage）。直接打開其他語言的網址時不轉走，只在畫面下方提供切換。搜尋引擎的爬蟲不會被轉走。
- 原始碼裡的繁體中文就是原文：畫面文字寫成 `t("中文")`，翻譯放在 `src/locales/<語言>.json`。新增或修改文字後，每個語言檔都要有同一句，`npm run check:i18n` 會列出缺少或多餘的句子，建置時也會檢查。
- 簡體中文版在 2026-12-23 依本人要求先移除：`/zh-hans/` 底下的舊網址會轉到同一頁的繁體中文版（`scripts/i18n-keys.mjs` 的 `moved`），使用任何中文瀏覽器的訪客也都看繁體中文。要恢復時，還原移除它的那個 commit 即可。
- 新增語言：在 `src/languages.ts` 加一筆，再建立對應的語言檔（`node scripts/i18n-keys.mjs --list` 會印出所有原文）。字型與長字排版在 `src/i18n.css`。
- 新增語言時也要有它的城市：`src/worlds/<語言>.ts`、`src/themes/<語言>.css`、`src/data/places.ts` 的一筆，再執行 `NODE_PATH=<Playwright 所在的 node_modules> node scripts/worlds/shoot.mjs <語言>` 拍圖片。只想先看造型，開發伺服器的 `/scripts/worlds/stage.html?lang=<語言>` 會單獨畫出那張桌子。
- 翻譯由 AI 產生，尚未經母語者校對；歌名、平台名稱與本人姓名保留原文。

## 無障礙

目標是 WCAG 2.2 AA，13 種語言、五個頁面、3D 與平面版都算在內。規則寫在 `DESIGN.md` 的「無障礙」。

- `npm test` 會算出每套主題配色的對比，不合格就失敗。
- `npm run build` 會照臺灣「網站無障礙規範」A 與 AA 的機器檢測碼查每一頁與每一份樣式（`scripts/a11y/codes.mjs`），不合格就失敗。
- `scripts/a11y/check.mjs` 用真的瀏覽器檢查建置好的網站：axe-core 的規則、文字、只有圖示的按鈕與背後畫面的實際對比（含 3D、滑鼠移上去與展開後的樣子、天空裡的日月飄到字後面時）、只用鍵盤走完整頁、400% 放大與加大字距、暫停鈕按下後是否全部停住。需要 Playwright 與 axe-core（用 `NODE_PATH` 指過去），用法寫在檔頭：

```sh
npm run build
NODE_PATH=<node_modules> node scripts/a11y/check.mjs            # 全部，很久
NODE_PATH=<node_modules> node scripts/a11y/check.mjs contrast ja home phone
NODE_PATH=<node_modules> node scripts/a11y/check.mjs pause 3d ko tablet   # 3D 版，平板
NODE_PATH=<node_modules> node scripts/a11y/check.mjs covered large desktop # 瀏覽器字級調成兩倍
NODE_PATH=<node_modules> node scripts/a11y/check.mjs covered spacing 320x640 # 最窄的手機，加大字距
NODE_PATH=<node_modules> node scripts/a11y/check.mjs covered hyphenless de # 不會自動加連字號的瀏覽器
NODE_PATH=<node_modules> node scripts/a11y/check.mjs islands phone         # LAI 島舞台的每個畫面
```

## 部署

GitHub Pages 的 Source 使用 **GitHub Actions**。Push 至 `main` 後，`.github/workflows/deploy-pages.yml` 會執行檢查、更新工具版本、建置並發布。也可在 Actions 手動執行。

每日台灣時間 09:17 會重新確認工具正式版並發布；GitHub 排程可能延遲。公開 repo 長期沒有活動時，GitHub 可能停用排程，屆時可在 Actions 重新啟用。CI 採 `--strict`，來源失敗時保留前一次成功的網站，不發布不完整更新。

目前使用免費的 `laitaiyuan.github.io`。未來可在 Settings → Pages 設定個人網域及 DNS；不必搬動原始碼。同時更新 `src/data/profile.ts` 的站點網址、兩個 HTML 的 canonical／分享網址、robots 與 sitemap，再重新部署。`PAGES_BASE_PATH` 由 Pages 設定取得，個人站預設為 `/`。

## 工具內容

- `src/data/toolbox.json`：工具介紹、分類、授權與入門資源。
- `src/data/toolboxReleases.json`：已確認的公開正式版快照。
- `src/data/toolboxReleaseNotes.json`：對應版本的繁中摘要。
- `npm run sync:tools`：從 GitHub API 更新版本；本機可選擇提供 `GITHUB_TOKEN`，不會送到瀏覽器。
- `scripts/build-toolbox-scene.py`：重新產生街景動畫圖層，需要 Pillow 與 NumPy。
- `docs/toolbox-art.md`：原創插畫來源與產製方式，以及首頁 3D 工具街怎麼重新產生。

不把工具的授權混為一談：Remotion 與 GitNexus 屬原始碼公開，各自依官方授權；Open Slide 與 MapLibre GL JS 的授權在頁面上分別標示。
