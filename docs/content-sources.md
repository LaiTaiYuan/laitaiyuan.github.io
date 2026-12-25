# 公開內容與來源

最後核對：2026-12-22。只記錄公開、可驗證及本人明確提供的內容。

## 身分與目前工作

- 姓名 Leonard Lai／賴泰元、Spotify 藝名 LeonardLai、個人 GitHub、YouTube 頻道、目前工作的公司 eGroupAI 由本人提供。
- [GitHub](https://github.com/LaiTaiYuan)、[LinkedIn](https://www.linkedin.com/in/%E6%B3%B0%E5%85%83-%E8%B3%B4-a5a594379/)、[YouTube 個人頻道](https://www.youtube.com/@%E8%B3%B4%E6%B3%B0%E5%85%83-l9j)。YouTube 頁面標題為「賴泰元」。
- Java、Spring Boot、RESTful API 與資料庫背景參考本人先前公開的 [my-portfolio](https://github.com/LaiTaiYuan/my-portfolio)；不沿用技能百分比與未核對的專案成效。
- [eGroupAI 官網](https://www.egroupai.com/zh-TW)介紹 AI Sandbox 的企業內網部署、知識與流程應用、資料與權限自主。首頁清楚標示為公司業務，未將公司所有成果歸為個人貢獻。
- LinkedIn 目前需登入，未推測完整任職年資、精確職稱或起迄時間。以可核對的實作里程碑呈現經歷。

## 電子名片

- 本人於 2026-12-22 要求把電子名片改成 [LynkYou 上的 @leonard](https://lynkyou.com/@leonard)，並做成立體的。首頁聯繫區、名片頁主要按鈕與 QR code（`scripts/build-card-qr.mjs`）都指向這張名片。
- 3D 名片上的照片、3D 公仔、姓名、職稱「AI Technical Program Manager」、公司與標語「讓 AI 走進每一個流程」都取自這張 LynkYou 名片。公仔存為 `public/images/leonard-figure.webp`（去背、縮小，未改造型）。
- 名片頁的問候語、公司全名益群健康資訊股份有限公司、LINE 連結、聯絡人檔（`contact.vcf`）與公司地址、總機、官網、關於我們連結，沿用本人於 2026-12-03 提供的 [eGroupAI 官方電子名片](https://www.egroupai.com/zh-TW/card/leonard-lai)，不另外改寫。
- 本人照片取自官方電子名片的 `/team-card/leonard-lai.jpg`，存為 `public/images/leonard-card-portrait.jpg`，再由 `scripts/build-images.py` 產生 240／480／720 的 AVIF／WebP。
- 名片上的手機與 Email 刻意不寫進本站 HTML 或 repo，避免被自動程式收集；訪客透過「存進通訊錄」（官方 vCard）或 LynkYou 電子名片取得。`scripts/check-site.mjs` 會確認首頁與名片頁沒有手機號碼或 `@egroupai.com` 信箱。

## 五個上線產品

- 本人於 2026-12-22 要求把公司做的作品官網放上首頁，並提供網址：[好理家在](https://www.familyfinhealth.com/)、[eGroupAI](https://www.egroupai.com/zh-TW)、[Gooldays](https://www.gooldays.com/)、[LynkYou](https://lynkyou.com/)、[MICEPass](https://www.micepass.com/)。首頁寫成「我和 eGroupAI 團隊一起做的」，不寫成個人獨力完成，也不寫個人在各產品的分工（未提供）。
- `src/data/works.ts` 的名稱、分類、標語、說明與標籤都改寫自各產品官網首頁當天的文字；沒有使用用戶數、成效或客戶名稱。egroupai.com 首頁介紹的產品是 AI Sandbox，因此以產品名稱呈現。
- 3D 螢幕上的畫面是同一天在桌面寬度下擷取的官網首頁第一屏，存為 `public/images/works/<id>-{768,1280}.webp`，未修改內容。官網改版後可重新擷取替換。
- 漂在螢幕旁的小物（房子與硬幣、晶片、唱片與照片、雙環與名片、入場票與長條圖等）是本站依產品主題自製的示意模型，不是各產品的標誌；LynkYou 的雙環呼應它官網首頁的主視覺。

## 好理家在與獎項

- [好理家在－財務健檢網](https://www.familyfinhealth.com/)：家庭財務健檢與專業協助的公開產品。
- 精選實作卡片模擬視窗中的好理家在 Logo，取自官網 `https://www.familyfinhealth.com/assets/images/DBS_logo.svg`（官網標示為「好理家在-財務健檢網官方 Logo」；2026-10-02 下載，原檔未修改，存為 `public/images/familyfinhealth-logo.svg`）。依本人要求放在介紹好理家在的位置，用來標示他參與開發與營運的專案，Logo 權利屬於好理家在；頁面只以 CSS 裁去畫布上下空白，不改色、不變形。
- [2025-12-09 獲獎消息](https://www.familyfinhealth.com/news/1)：馴錢師以好理家在獲 2025 IT Matters「AI Selected 社會影響力獎」。獎項在本站歸屬專案／團隊。
- [輔大資管系 2025-12-10 報導](https://www.instagram.com/p/DSEMGJgD8Nz/)與[同篇 Facebook 貼文](https://www.facebook.com/FJUIM/posts/1316354283624666)：指出賴泰元為第 32 屆系友，運用 AI 完成系統開發及營運。本人角色採此報導的可核對描述。
- 報導中的創辦人「賴政昌」是另一人；本站不把創辦人身分或公司成立年份套用至賴泰元。

## 醫療 AI

- [台大癌醫 2026-04-23 官方消息](https://www.ntucc.gov.tw/nurse/news/68/1199)：乳房外科團隊獲台灣專科護理師學會「AI 賦能健康進行式」銅獎，文內明確感謝「賴泰元工程師的專業技術指導」。
- 以「專業技術指導」描述本人角色；獎項歸於醫療團隊。未聲稱任何臨床成效或個人醫療資格。

## 個人價值與 AIEC 送測經驗

- 本人確認核心價值為喜歡聽故事、寫故事、創造故事，並希望邀請訪客分享自己的故事。
- 本人確認台灣價值同時包含自由民主、尊重多元、以人為本，以及在地信任與資料自主；採溫和自然的文字呈現。
- 本人確認參與 AIEC LLM 模型送測的工作涵蓋準備、流程協調、模型調校、測試與結果分析、報告整理及結果檢視。
- 首頁網點故事的三個章節（聽故事、寫故事、一起創造故事）改寫自上述核心價值與首頁既有文字（關於我、精選實作的說明），未加入新的經歷、成果或數字。
- 「Full Stack 疊疊樂」每一層的標籤取自上述已確認的技能與經歷（資料庫、Java、Spring Boot、RESTful API、AWS、AI 應用、AIEC LLM 送測、音樂創作）與首頁既有文字（聽故事、寫故事、好奇心、一起創造）。實習生到獅子王的稱號只是遊戲分數，不代表任何職稱或資格。
- [AIEC 官方網站](https://www.aiec.org.tw/)提供評測制度與資訊；[數位產業署 2026-09-02 說明](https://web.moda.gov.tw/ADI/news/latest-news/20538)談及台灣語言、社會文化與價值觀的在地評測脈絡。這些資料是制度背景，個人參與範圍來源為本人提供。
- 未提供模型名稱、個別成績、送測年份或報告公開權限，不推測、不將公司評測數字套用為個人成績。AIEC 送測經驗不列入個人證照。

## 證照

- [Credly 驗證頁](https://www.credly.com/badges/2c818479-99cf-4a50-a270-5c01c69c908d)：AWS Certified Solutions Architect – Associate，持證人 Leonard Lai。
- 核發機構 Amazon Web Services Training and Certification；核發 2024-04-15，有效至 2027-04-15。
- 徽章使用該驗證頁提供的官方圖片，連回驗證頁。未把頁面推薦的其他證照當成個人資格。

## 音樂

- 本人確認 [Spotify artist 4Spm3n5CXCuQGDG1Gg76QG](https://open.spotify.com/artist/4Spm3n5CXCuQGDG1Gg76QG) 為自己的作品。曲名、共同藝人、時長與封面由其官方 Spotify 嵌入資料核對。
- 曲目：展翅 - 高98甲，我們巔峰見（LeonardLai）、Aurora in July（LeonardLai）、Baby RAP（LeonardLai, LAI, TAI-YUAN）、賴沛小蘋果（LeonardLai, LAI, TAI-YUAN）、歡迎光臨，小孩（Pinhsu, LeonardLai）。
- 2026-10-24 新增「展翅 - 高98甲，我們巔峰見」：本人告知 Spotify 有新作品，Spotify 藝人作品頁列出此單曲，2026-10-22 發行；曲名、藝人、時長（265,920 毫秒，四捨五入為 4:26）與封面以官方嵌入資料核對。同名 MV 在本人 YouTube 頻道（https://www.youtube.com/watch?v=w-iRX68osZo，標題與頻道以 YouTube oEmbed 核對）。Apple Music、Amazon Music 與 YouTube Music 尚未核對此首，下面三個平台的核對只涵蓋前四首。
- [Apple Music](https://music.apple.com/tw/artist/leonardlai/1741625275)：以 Apple 官方 iTunes Search／Lookup API 核對藝人 ID 與合作歌曲。
- [Amazon Music](https://music.amazon.in/artists/B0D1W2MFNP/leonardlai)：核對上述目錄與發行年份；Aurora in July 為 2026，Baby RAP 與賴沛小蘋果為 2025，歡迎光臨，小孩為 2024。
- [YouTube Music 主題頻道](https://www.youtube.com/channel/UCWZX3VDdDFLlFQTJWGzFdCg)顯示相同四首作品。平台上架時間與原發行時間不同，不以 YouTube 上架日覆蓋原發行年份。
- YouTube 個人頻道與平台自動建立的音樂主題頻道分別標示，保留本人指定的個人頻道。
- 不儲存音訊或歌詞；封面引用 Spotify 官方圖片網址；播放使用官方嵌入播放器或平台外連。

## 品牌標誌

- 本人提供（2026-10-02）：標誌原檔 `public/brand/lai-logo.svg`（主標誌，淺色背景）、`lai-logo-reversed.svg`（反白版，深色背景）與 `lai-app-icon.svg`（App 圖示 512×512），原樣收錄並保留檔內中繼資料；favicon 與各尺寸 PNG 由 App 圖示產生。
- 概念依本人說明：LAI 三個字母；A 是左右雙色的實心金字塔，中間原本的三角形挖空換成一顆琥珀色四芒星，代表「AI 的核心」；L 的腳斜切的角度跟 A 的左斜邊平行。本人指定只用四色：深藍 #0A3A9E（L、I、深色背景）、亮藍 #2E8BFF（A 左半）、淺藍 #7DB8FF（A 右半）、琥珀黃 #FFB020（星芒，只用在點綴）。
- 本人確認（2026-10-02）：L 同時代表姓氏「賴」與英文名 Leonard；主色用藍色，因為本人喜歡藍色；本人小時候想當導演，故事舞台的「ACTION!」爆炸框沿用這個設定。
- 部件說明中「I 是一根深藍直筆，也是『我』」是依上述概念撰寫的品牌敘事；標語「AI 放大能力，故事留下溫度」沿用本人既有用語。未加入新的經歷、成果或數字。

## 我的人生最後一哩路

- 片名副標「一輩子要完成的夢想」依本人要求（2026-10-02）加上，說明這一哩路是一輩子要完成的夢想。
- 本人提供（2026-10-02）：人生最後一哩路想完成的夢想，是把身邊遇到的人、事、物都做成數首歌；也希望做出來的故事與回憶能成為經典、持續詠唱（頁面「序」與片尾的願望句即本人原話）。
- 已完成：寫給老婆 3 首、小孩 4 首（其中一首是小孩們的 RAP 團體歌）、eGroup 團隊 James 1 首；2026-10-24 本人另提供：eGroup 團隊 Ivy 1 首、高中同學 1 首。尚未完成：爺爺奶奶、阿公阿嬤、爸爸媽媽、媽媽那邊的姨丈阿姨們、媽媽那邊同一輩的表兄弟姊妹、爸爸那邊的姑姑大伯們、eGroup 團隊、大學同學。人名只用本人清單上的稱謂與本人提供的「James」「Ivy」；本人寫的是「團隊的 Ivy」，依 James 一站的寫法標成「eGroup 團隊・Ivy」。
- 已上架的歌與寫給誰由本人對應（2026-10-02）：老婆——Aurora in July；小孩——Aurora in July、Baby RAP、賴沛小蘋果、歡迎光臨，小孩（Aurora in July 依本人選擇同時列在老婆與小孩兩站）；eGroup 團隊・James——本人 YouTube 頻道的「James之歌」（https://www.youtube.com/watch?v=cLasHwXHVpE，標題以 YouTube oEmbed 核對）。2026-10-24 本人另對應：eGroup 團隊・Ivy——「IVY 生日快樂MV」（https://www.youtube.com/watch?v=Sq1yCRfcBmI）；高中同學——「展翅 - 高98甲，我們巔峰見」MV（https://www.youtube.com/watch?v=w-iRX68osZo，本人更正後提供的公開網址）。兩支影片的標題以 YouTube oEmbed 核對，皆在本人「賴泰元」頻道；Ivy 一站的心意句提到生日，取自影片標題。Spotify 連結取自上方已核對的曲目 ID；其餘完成的歌未列出連結。
- 序的前四句與每一站的一句話（`src/data/lastMile.ts` 的 `story`）由本站依上述夢想撰寫，只寫心意與願望，不寫未經本人提供的回憶或事實，本人可隨時改寫。

## LAI CITY 開放世界遊戲

- 依本人要求（2026-12-23）：「在某個地方也可以設計一套開放世界的遊戲，讓獅子當作主角，走過各關卡就是順便認識我這個人做的所有事情，沈浸式體驗，好玩有趣，3D 立體寫實風格，GTA6 風格」。風格只取寫實光線與自由探索的氣氛；城市、模型、介面、台詞、音樂與程式都是本站原創，沒有使用任何遊戲的角色、素材、商標或字型。
- 每一關過關後的介紹沿用本頁其他段落已確認的內容與首頁文字（`src/data/city.ts` 直接引用 `src/data/works.ts`、`profile.ts` 與首頁字句）：輔大資管第 32 屆、後端開發、AWS 認證、AI Sandbox、好理家在與獎項、台大癌醫的專業技術指導、AIEC 送測、LynkYou、Gooldays、MICEPass、工具小舖、音樂與最後一哩路。
- 關卡裡發生的事是虛構的遊戲情節（撿課本、躲巡邏機、載機器人去醫院、接來賓），不代表實際事件；城市、街名與建築也不是真實地點的復原。路人不代表任何人。
- 「AI 也要考在地題」的題目取自常識：台灣藍鵲是台灣特有種；石虎是野生動物，不是橘貓；珍珠是木薯粉做的。題目不是 AIEC 的試題，也不代表任何模型的成績。

## LAI 群島

- 依本人要求（2026-10-24）在首頁加入互動群島。呈現方式（等大島塊拼成一個輪廓、點島飛入、島與島之間的動線、晨昏光線）參考本人提供的網址 https://puma.taipei/heart-island ，依本人要求只參考呈現與前端技術（three.js）；島形、模型、文字與程式皆為本站原創，未使用該站的素材或內容。
- 三座島的形狀就是品牌標誌 LAI（與 `public/brand/lai-logo.svg` 同一組座標），「你的島」是留給訪客的空白小島。
- 地標說明取自本頁已確認的內容：資料庫、Java、Spring Boot、RESTful API 與 AWS 認證（專長與證照）；疊疊樂；LAI 標誌的 AI 核心之星（品牌標誌）；好理家在與 2025 IT Matters 獎項、台大癌醫的專業技術指導與團隊銅獎（精選實作）；AIEC 送測的三個步驟；音樂作品首數與最新單曲取自 `src/data/profile.ts`，最後一哩路已完成首數取自 `src/data/lastMile.ts`；工具小舖與「分享你的故事」沿用首頁文字。「島跟島之間也靠 API 橋來回」是依專長寫的玩笑，不代表任何系統架構。
- 島上的角色依本人要求（2026-10-24）都是動物：台灣藍鵲、小獅子與海龜只是插畫角色，路線「聽 → 寫 → 創」沿用首頁的核心價值，不代表實際工作流程或成果。本人看過第一版後要求（同日）「產品級優化建模」、「更生動一點」：書桌前的 3D 獅子依首頁獅子（圓眼鏡、藍色耳機、鬃毛）建模；Java 咖啡館的台灣黑熊店長、唱片機旁的石虎、外海的台灣白海豚、燈塔旁的海鷗與夜晚的螢火蟲都只是插畫角色，不代表任何人或事實。獅子的台詞沿用 `src/data/lionQuips.ts` 的語氣，其中「Spring Boot 啟動中，先泡杯咖啡」與「LLM 很有自信，但答錯了」是既有台詞。
- 獅子工作桌旁的橘白貓（2026-10-24）：依本人提供的照片卡通化（橘色虎斑、白色胸口與腳掌、鼻樑白紋、琥珀綠眼睛），是插畫角色；網站未放照片，也未寫貓的名字或任何關於牠的事。導覽「桌邊的橘白貓窩著陪他」只描述畫面。
- 獅子工作桌前的小白兔（2026-10-25）：本人要求「再做一隻小白兔，上面有一個沛字」。是插畫角色，「沛」以網站字型寫在肚子上；網站沒有說明這個字指誰或任何相關的事，導覽「肚子上寫著「沛」的小白兔坐在桌前」只描述畫面。牠的對白與 4 個彩蛋（開心跳 binky、兔子跺腳、貓兔好朋友、晨昏兔）同樣是玩笑，貓和兔子一起冒愛心只是畫面。兔子小知識取自常識：開心時會跳起來扭身（binky）；受驚或不高興時用後腳跺地，生氣時會轉身背對；清晨與黃昏最活躍；鼻子常常抽動，兩耳能各自轉動；門牙會一直長；以牧草為主食，紅蘿蔔是點心；抱兔子要托住臀部，不可抓耳朵；兔子不宜泡水，濕了要擦乾。
- 本人同日要求群島「更多互動、更豐富、藏很多有趣的梗與彩蛋、也可以拖拉」：點地標、抱動物與 12 個彩蛋的對白在 `src/data/islandPlay.ts`，語氣同獅子台詞，都是玩笑，不新增成果、數字或經歷；地標的梗只用該地標已有的內容（資料庫、Java、AWS、疊疊樂、AI、送測、音樂、工具、最後一哩路、你的故事）。動物小知識取自常識：石虎是保育類、耳後有白斑；台灣藍鵲是台灣特有種，會護巢；台灣黑熊是台灣特有亞種，胸前有白色 V 字；台灣白海豚成年後呈粉紅色；貓咪慢慢眨眼表示放鬆與信任。彩蛋的找到紀錄只存在訪客自己的瀏覽器（localStorage），不傳到任何地方。
- 群島改成動物森友會風格（2026-12-22）：本人要求「更立體、動物森友會風格、要有質感」。只參考整體氣氛（圓潤的黏土質感、草皮斷崖、果樹、氣球禮物），所有模型、貼圖與配色都以程式自行產生，沒有使用任何遊戲的角色、素材、商標或文字。第 18 個彩蛋「天上的禮物」的對白是玩笑。2026-12-25 本人要求「更精緻、操作更直覺，以動物森友會為目標」，加上小獅子導遊與島上的擺設，同樣全部原創；導遊的對白（背包裡的餅乾、會游泳等）是玩笑，不代表任何事實。
- 「島民機」（2026-12-25）：本人要求「把台灣 Threads 上面的梗，搭配我裡面故事，串起好笑的有趣的應用，也可以放上至少 50 個諧音梗笑話」。16 則貼文的劇情、留言、帳號名稱與 85 個諧音梗都是本站寫的玩笑，只借用當時臺灣 Threads 常見的句型（請去高麗菜那桌、留友看、從夯到拉、我再 ven 一次、你是否在雪山救過一隻狐狸、我要驗牌等），沒有轉貼任何人的貼文，也沒有使用 Threads 的標誌。每則貼文按「我要驗牌」出現的說明才是事實，都取自本文件已確認的內容。「你是誰」的測驗結果只是遊戲。動物大頭照是從本站 3D 群島拍下來的（`public/images/islands/`）。
- I 島改名「賴島」（2026-10-30）：本人要求整座島就叫「賴島(導)」，用幽默的方式偷偷透露小時候的夢想之一是當導演（同 2026-10-02 本人確認的設定）。島名標籤與導覽照本人寫法標成「賴島(導)」；獅子說的「選錯字了」是注音輸入法的玩笑。唱片行與工具小舖之間的導演椅（椅背寫「賴導」）、寫著「賴島」的場記板、攝影機、燈與大聲公都是插畫道具。導覽的「長大先當了島主，唸起來一樣，算圓夢一半」與「整座島都是片場」，以及「片酬是罐罐跟紅蘿蔔」、「預算只夠拍一座島」、「劇組便當」等對白都是玩笑，不代表任何影視作品、拍攝經歷或事實；第 17 個彩蛋「賴導開拍」（電影黑邊與「賴導 作品」字樣）只是畫面效果。

## 3D 台灣地圖

- 「立足台灣」旁的六角柱地圖由 `scripts/build-taiwan-hexes.mjs` 產生（`src/data/taiwanHexes.json`）。輪廓來自 npm 套件 [taiwan-atlas](https://www.npmjs.com/package/taiwan-atlas) 2021.9.20 的 `nation-10t.json`（MIT，© 2020 Daniel Kao），其界線資料為內政部開放資料（政府資料開放授權條款第 1 版）。原檔只在產生時讀取，不隨網站發布。
- 每個六角柱寬約 11.5 公里；高低是示意，朝中央山脈的方向升高，不是實際高程。金門與馬祖照一般印刷地圖的慣例畫得比實際靠近。澎湖、小琉球、綠島與蘭嶼因面積小於格子，以人工補上位置。

## 圖像

- `public/images/leonard-it-matters-2025.jpg`：本人提供的 2025 IT Matters Awards 形象照，原圖複製。
- 關於我的立體照片由這張原圖拆成兩層：`leonard-it-matters-2025-figure.webp` 是去背後的本人（只去背與縮小，未修改外觀），`leonard-it-matters-2025-wall-*` 是同一面典禮背板，把本人與他的影子所在的範圍以周圍的背板補滿。兩層疊回原位就是原本的照片，沒有換場景或加入其他人事物。去背使用 rembg 發布的 ISNet 通用模型，在本機執行，照片未上傳到任何服務。
- `public/images/leonard-lion-studio.png`：本站原創 AI 插畫，依本人指定以獅子作為 Leonard 的代表角色，包含眼鏡、耳機、程式與音樂工作桌。`public/images/lion/` 內的底圖與動態圖層皆由此檔以 `scripts/build-lion-scene.py` 衍生（見 `lion-art.md`）。
- 首頁獅子的台詞（`src/data/lionQuips.ts`）是以獅子口吻寫的玩笑：台灣日常、工程師梗與站內導覽。提到的技術（Java、Spring Boot、LLM 送測）、音樂、疊疊樂與工具小舖都來自本頁已確認的內容，不新增成果、數字或經歷。蜜蜂笑話（「蜜蜂小時候叫甚麼？小蜜蜂！那老蜜蜂叫甚麼？高齡蜂……」）由本人提供（2026-10-02）。
- 既有工具小舖插畫見 [toolbox-art.md](toolbox-art.md)。
- 首頁的 3D 工具街（2026-12-22）：本人要求把這一段「做出立體感，3D 皮克斯風格」。只取動畫電影那種圓潤、有毛、有溫暖打光的質感；角色與店面沿用本站原本插畫裡的橘貓、海狸、薄荷綠鳥與浣熊，全部以程式雕塑、上色與打光（`scripts/street/`），沒有使用任何電影或第三方的角色、模型、貼圖、商標或文字。「貓導演」「海狸工程師」「鸚鵡老師」「浣熊嚮導」只是四個工具分類的角色名，不代表任何人。
- 地球儀上的海岸線來自 npm 套件 [world-atlas](https://www.npmjs.com/package/world-atlas) 2.0.2 的 `land-110m.json`（ISC），資料為 [Natural Earth](https://www.naturalearthdata.com/)（公有領域），簡化後存在 `scripts/street/land.json`；只用來畫貼圖，不隨網站發布。
- `public/og-image.png`：本站自製社群分享卡，以同一組品牌文字、色彩與獅子插畫排版。
