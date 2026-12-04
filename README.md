# 租屋通（前端）

[租屋通](https://rental.imallenlai.com) 協助房東與房客在簽約前查詢租賃糾紛的**法院判決**，以及其他會員分享的**網友回報**，降低遇到惡房東、惡房客的風險；看房前也可以順手查詢地點的**地質風險**（土壤液化潛勢、鄰近活動斷層）。

後端 API：[`luckstar77/api-judicial-cases`](https://github.com/luckstar77/api-judicial-cases)（契約見該 repo 的 `docs/api-v1.md`）。

## 技術架構

| 類別     | 使用套件                                           |
| -------- | -------------------------------------------------- |
| 建置     | Vite 6、TypeScript 5（strict）                     |
| UI       | React 18、MUI v6 + `@mui/icons-material`           |
| 資料存取 | TanStack Query v5、axios                           |
| 路由     | react-router-dom v6（data router、lazy routes）    |
| 表單     | react-hook-form + zod                              |
| 登入     | Firebase v11（僅手機簡訊驗證）                     |
| 地圖     | react-simple-maps（TopoJSON）、Leaflet（地質風險） |
| SEO      | react-helmet-async                                 |
| 測試     | Vitest + Testing Library + MSW v2、Playwright      |
| 程式品質 | ESLint（typescript-eslint、react-hooks）+ Prettier |

Node 版本：22（見 `.nvmrc`），套件管理：npm。

## 專案結構

```text
src/
├── app/            # 應用程式外殼：路由、Provider、主題、版面（TopBar / BottomNav / Footer）
├── features/       # 依功能切分，各自包含 api / hooks / components / 頁面
│   ├── auth/       # 登入、註冊、簡訊驗證、RequireAuth
│   ├── cases/      # 網友回報：列表、詳情、發文
│   ├── engagement/ # 按讚與留言（判決、回報共用）
│   ├── geo-hazards/ # 地質風險查詢：Leaflet 地圖（lazy）、地址搜尋（geocoder.ts）、目前位置、液化／斷層結果
│   ├── home/       # 首頁區塊與站台統計
│   ├── judgments/  # 判決查詢、判決詳情；高風險名單與地圖元件保留但目前不在首頁呈現
│   └── profile/    # 會員資料
├── pages/          # 不屬於單一功能的頁面（首頁、FAQ、關於我們、404）
├── shared/         # 跨功能共用：API client、常數、元件、hooks、工具函式
├── mocks/          # MSW handlers 與模擬資料（依 API 契約實作）
├── asset/          # 臺灣縣市 TopoJSON
└── test/           # Vitest setup 與 render helper
e2e/                # Playwright smoke tests
public/             # 靜態資源（icon、manifest、OG 圖、MSW worker）
```

命名規則：元件檔案使用 `PascalCase.tsx`，其餘檔案使用 `kebab-case.ts`。

## 常用指令

| 指令                | 說明                                                                    |
| ------------------- | ----------------------------------------------------------------------- |
| `npm run dev`       | 啟動開發伺服器（http://localhost:3011），串接 `.env.development` 的 API |
| `npm run dev:mock`  | 以 mock 模式啟動，所有 API 由 MSW 模擬，不需要後端                      |
| `npm run build`     | 型別檢查並建置到 `dist/`                                                |
| `npm run preview`   | 預覽建置結果                                                            |
| `npm run lint`      | ESLint（不允許任何 warning）                                            |
| `npm run typecheck` | TypeScript 型別檢查                                                     |
| `npm run format`    | Prettier 格式化                                                         |
| `npm test`          | Vitest 單元與元件測試                                                   |
| `npm run test:e2e`  | Playwright smoke tests（自動以 mock 模式啟動 dev server）               |

第一次執行 e2e 前請先安裝瀏覽器：`npx playwright install chromium`。

## 環境變數

| 變數                                | 說明                              | 設定位置                                           |
| ----------------------------------- | --------------------------------- | -------------------------------------------------- |
| `VITE_API_BASE_URL`                 | API 位址（含 `/v1`）              | `.env.development`、`.env.production`、`.env.mock` |
| `VITE_API_MOCK`                     | `true` 時啟用 MSW 模擬 API        | `.env.mock`                                        |
| `VITE_FIREBASE_API_KEY`             | Firebase 設定                     | `.env.local`（不進版控）                           |
| `VITE_FIREBASE_AUTH_DOMAIN`         | Firebase 設定                     | `.env.local`                                       |
| `VITE_FIREBASE_PROJECT_ID`          | Firebase 設定                     | `.env.local`                                       |
| `VITE_FIREBASE_STORAGE_BUCKET`      | Firebase 設定                     | `.env.local`                                       |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase 設定                     | `.env.local`                                       |
| `VITE_FIREBASE_APP_ID`              | Firebase 設定                     | `.env.local`                                       |
| `VITE_MEASUREMENT_ID`               | Firebase Analytics measurement ID | `.env.local`                                       |

Firebase 相關變數請放在 `.env.local`（已列入 `.gitignore`），**不要提交到版控**。Google Analytics 只會在正式環境且非 mock 模式下載入。

**查詢的座標不進網址**：地質風險頁選定的位置很可能是使用者的住處，所以只放在瀏覽紀錄的 state（重新整理、上一頁都還在），頁面也只從 state 讀位置。
帶座標的連結（`…?lat=…&lng=…`）仍然可用：全站啟動、建立 router 之前（`createAppRouter` → `tidyAddressBar`），就把座標搬進同一筆瀏覽紀錄的 state、從網址拿掉，不分路徑。
這也是 Google 對 Analytics 的要求：經緯度屬於不可傳送的精確位置，網址和參數裡都不能有（[Best practices to avoid sending PII](https://support.google.com/analytics/answer/6366371) 的 Geolocation、Page URLs and titles 兩節）。

改程式時請守住三個前提：

- **站內不產生帶座標的網址**。要帶著位置連到地質風險頁，請用 `navigate(ROUTES.geoHazards, { state: toPointState(...) })`；寫在網址上的座標不會顯示。
- **router 一律經 `createAppRouter` 建立**，不要直接呼叫 `createBrowserRouter`。
- **站內的網址一律用 `src/shared/constants/routes.ts` 的 `build…Path` 或 `setSearchParams` 產生**，不要自己拼查詢字串（原因見下一節）。

本站改不了的只有瀏覽器自己的歷史清單（例如 Chrome 的「記錄」頁）：使用者當初點的那條帶座標連結會留在那裡。上一頁、下一頁走的那一筆，網址已經換成不帶座標的。

### Google Analytics 的設定

程式這邊是標準接法（`src/shared/utils/analytics.ts`）：啟動時載入 gtag.js，`send_page_view: false`，每次換頁由網站送一筆 `page_view`。

另外有四項設定在 GA 後台、不在這個 repo 裡。換資源或重建資料串流時要重設，位置是「管理 → 資料串流 → 租屋通」。設定有沒有生效，可以看公開的 `https://www.googletagmanager.com/gtag/js?id=G-85N9BLD4JG` 內容（例如 `vtp_redactQueryParams`）：

| 設定                                                                    | 值                                                                                            | 原因                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 加強型評估 → 網頁瀏覽 → 顯示進階設定 → 「頁面根據瀏覽器記錄事件而變更」 | 不勾選                                                                                        | 換頁已由網站自己送；勾選的話每次站內換頁會算兩次                                                                                                                                                                       |
| 加強型評估 → 站內搜尋                                                   | 關閉                                                                                          | 開著的話，GA 會把網址上 `keyword` 的值另外放進 `view_search_results` 事件的 `search_term` 欄位送出，資料遮蓋管不到那個欄位。本站的搜尋字是姓名、電話或身分證字號                                                       |
| 遮蓋資料 → 網址查詢參數                                                 | `keyword`、`lat`、`lng`、`lon`、`long`、`latitude`、`longitude`、`latlng`、`ll`（不分大小寫） | 頁面網址、來源頁、外連連結上若有這些參數，gtag.js 在瀏覽器端把值換成 `(redacted)` 才送出。`keyword` 是搜尋的姓名、電話或身分證字號；座標那幾個是第二道防線（座標本來就不進網址）                                       |
| Google 代碼 → 進行代碼設定 → 允許納入使用者提供的資料                   | 不勾選                                                                                        | 勾選時，代碼會自動在頁面上找像電子郵件、電話、姓名、地址的字串，交給接受這類資料的產品。本站的搜尋框和登入表單會輸入姓名與電話，而且沒有用到這項功能。這個代碼是代碼管理工具容器，改完要按右上角的「提交」發布才會生效 |

「遮蓋資料 → 電子郵件」維持開啟，這是 Google 對新資源的預設值。

資料遮蓋只認上表的參數名稱，照字面比對，而且只處理 `?` 之後的查詢參數。本站用 URLSearchParams 讀參數，會先解開名稱裡的編碼（`key%77ord` 讀成 `keyword`），所以啟動時 `tidyAddressBar` 把網址列的查詢字串改成標準寫法，兩邊對同一個網址的判讀才會一致；站內產生的網址本來就是標準寫法。瀏覽器沒讓改成的那一次載入（例如網址過長），`initAnalytics` 不啟動 GA。

遮蓋處理不了的情況裡，有三種由程式在送出前改掉（Google 同一份文件的 Page URLs and titles 一節列的做法）：

- **`#` 之後的部分**：`page_view` 不送。
- **來源頁的路徑和參數**：來源頁（`page_referrer`）只送到網站為止，例如 `https://www.google.com/`。來源頁是別人的網址，寫法本站控制不了：對方若把座標寫在路徑上（例如 `/place/25.03,121.56`），又設定把完整網址交給下一站（`Referrer-Policy: unsafe-url`），Chrome 和 Firefox 會照給。
- **頁面標題**：GA 用的標題一律是網站給的（`gtag('set', { page_title })`），不是分頁上的標題：啟動時先給網站的預設標題，之後每一頁經 `<Seo>` 給自己的標題。分頁標題含使用者輸入的字或網友自己寫的內容時，`<Seo>` 要另外給 `analyticsTitle`；判決與網友回報的搜尋結果頁（標題有搜尋字）、回報詳情頁（標題是網友寫的）都是這樣。資料還在載入時，`page_view` 帶的是載入中的標題（判決詳情頁是「判決詳情」，載入完成後的事件才帶案由與字號）。

瀏覽器向 Google 發請求時還會帶 Referer 標頭。那不是 GA 的事件欄位，資料遮蓋管不到，所以 `index.html` 用 `<meta name="referrer" content="strict-origin-when-cross-origin">` 寫明來源頁只給到網站為止。新版瀏覽器預設就是這樣；寫明之後，舊版瀏覽器、或主機日後送出較寬鬆的 `Referrer-Policy` 標頭時，也不會把帶搜尋字的網址交出去。

搜尋字因此不會送到 GA。報表上看得到搜尋結果頁被看了幾次（網址是 `/judgments?keyword=(redacted)`），看不到搜了什麼。

本站自己的網址上，別的參數名稱、寫在參數值或路徑裡的座標不會被遮蓋。那些寫法本站不會讀成查詢地點或搜尋字，靠的是上面「站內不產生帶座標的網址」這條前提。

正式站的評估 ID 是 `G-85N9BLD4JG`（GA 資源 `rental.imallenlai.com`）。`VITE_MEASUREMENT_ID` 是 Firebase 設定的一部分，對應另一個資源（`rental-test-e3afa`）；網站沒有啟用 Firebase Analytics，那個資源不會收到資料。

## Mock 模式

`npm run dev:mock` 會在瀏覽器啟動 MSW，依照 API 契約回應所有端點（`{ status, code, data }` 格式、分頁、錯誤碼、個資遮罩）。資料存在記憶體中，重新整理頁面即重置。

- 示範帳號：手機 `0912345678`、密碼 `password123`（變更密碼時需輸入目前密碼）
- 只用簡訊登入、尚未設定密碼的帳號：手機 `0922333444`（以簡訊登入，可直接設定第一組密碼）
- 簡訊驗證：任意手機號碼皆可，驗證碼固定為 `123456`（不會呼叫 Firebase）
- 可搜尋的判決姓名範例：`王大明`、`林美玲`、`劉文雄`
- 地質風險（`/geo-hazards`）：液化等級依座標決定（臺北東區＝高、板橋＝中、高雄前鎮＝低、其他＝未調查區），斷層跡為簡化的假資料（`(25.08, 121.5)` 位於山腳斷層上，可看到「150 公尺內」提醒）。液化圖層用假的圖磚主機（`liquefaction-tiles.mock.test`，由 MSW 回應）：圖磚中心落在上述分區內就整張上色，只供示意。
- 地址搜尋（Nominatim）也由 MSW 攔截、不會連到 OpenStreetMap：可搜尋 `台北101`、`板橋車站`、`高雄市前鎮區中山二路`、`車站`（多筆結果）；`臺北市信義區市府路1號` 模擬「門牌查不到、去掉門牌後定位到路段」。
- 測試中要觸發 `20400`（圖資尚未同步）：把 `createMockDb()` 的 `geoHazardDatasets` 某筆 `isAvailable` 設為 `false` 再 `server.use(...createHandlers({ db }))`；座標超出範圍則回 `40000`。

## 第三方服務（地質風險頁）

| 服務                                     | 用途                                                                                       | 備註                                                                                                                                                                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 內政部國土測繪中心 臺灣通用電子地圖 WMTS | 地圖底圖 `wmts.nlsc.gov.tw`                                                                | 標示「內政部國土測繪中心」                                                                                                                                                                                                                         |
| 地調中心 土壤液化潛勢圖磚                | 半透明疊圖                                                                                 | 網址樣板由 `GET /v1/geo_hazards/datasets` 的 `tileUrlTemplate` 提供，**不寫死在前端**；沒有或不是 `https://` 時不顯示這個圖層。只要官方涵蓋範圍內的圖磚（`MAP_CONFIG.liquefactionBounds`，目前是臺灣本島；範圍外官方回 404），官方若納入離島再放寬 |
| OpenStreetMap Nominatim                  | 地址／地標轉座標（`src/features/geo-hazards/geocoder.ts`，日後換 TGOS／Google 只改這個檔） | 只在送出時查詢、每秒最多 1 次、不帶任何自訂 header（不用 `apiClient`）、頁面標示 © OpenStreetMap contributors，並說明輸入的文字會送到該服務                                                                                                        |

- Leaflet 與其 CSS 只在地質風險頁 lazy 載入，不會進首頁 bundle。
- 地質風險頁的 e2e 會攔截所有外部主機（假造圖磚、擋掉其他請求），測試不連外。

## 部署

`.github/workflows/ci.yml`：

- `test` job（PR、push 到 `main`）：lint → typecheck → 單元測試 → build → Playwright e2e（mock API）。
- `deploy` job（只在 push 到 `main` 且 `test` 通過後，`production` environment）：以 secrets 建置後上傳 S3：
  - `assets/` 底下帶 hash 的 JS / CSS：`Cache-Control: public, max-age=31536000, immutable`。
  - 其他檔案：`Cache-Control: public, max-age=3600`。
  - `index.html` 最後上傳：`Cache-Control: no-cache`，上傳後比對 S3 上的內容與本次 build 一致。
    CloudFront 對這個檔案每次都向 S3 重新確認（回應標頭 `x-cache: RefreshHit from cloudfront`），新版上傳後不必 invalidate 就會生效。
  - 不使用 `--delete`：舊版（CRA）的 `/static/*` 必須保留，CloudFront 快取的舊 `index.html` 才載入得到舊 JS。
  - 有設定 `CLOUDFRONT_DISTRIBUTION_ID` 時才 invalidate `/index.html` 與 `/`（目前沒有設定，也不需要）。

需要的 GitHub secrets：`AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY`、`AWS_REGION`、`S3_BUCKET`、`VITE_FIREBASE_API_KEY`、`VITE_FIREBASE_AUTH_DOMAIN`、`VITE_FIREBASE_PROJECT_ID`、`VITE_FIREBASE_STORAGE_BUCKET`、`VITE_FIREBASE_MESSAGING_SENDER_ID`、`VITE_FIREBASE_APP_ID`、`VITE_MEASUREMENT_ID`，選填 `CLOUDFRONT_DISTRIBUTION_ID`。`VITE_API_BASE_URL` 來自已提交的 `.env.production`，不要另外設成 secret（空值會蓋掉 `.env.production`）。

- SPA 路由：CloudFront 需將 403 / 404 導回 `/index.html`（回應 200）。
- `public/mockServiceWorker.js` 會一併輸出，但只在 mock 模式註冊，正式環境不會啟用。

## 其他說明

- JWT 存在 `localStorage` 的 `token` key，與舊版相容。改密碼成功後後端會撤銷所有舊 token，前端立即改存 `PATCH /v1/users/me` 回傳的新 token；任何 HTTP 401 都會清除登入狀態。
- 舊網址 `/upload` 會自動導向 `/cases/new`。
- `src/asset/taiwan-counties.topo.json` 由舊版的 `taiwanCountry.json`（GeoJSON，約 9 MB）以 mapshaper 簡化轉為 TopoJSON（約 67 KB）：

  ```sh
  npx mapshaper@0.6 taiwanCountry.json -filter-fields NAME_2014 -rename-fields name=NAME_2014 \
    -rename-layers counties -simplify 4% keep-shapes -o format=topojson quantization=10000 taiwan-counties.topo.json
  ```
