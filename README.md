# 🔥 Phoenix: PSX analysis app (personal use)

Phoenix do hisson se bani hai:

1. **App** (`index.html` + `assets/`): aap ke phone par chalne wali web app. GitHub Pages par free host hoti hai.
2. **Robot** (`robot/` + `.github/workflows/phoenix.yml`): GitHub Actions par 24 ghante chalta hai.
   - Market time mein har ~10 minute chalta hai.
   - Raat aur weekend par har ghante chalta hai.
   - PSX ka data parhta hai, analysis karta hai, `data/` folder update karta hai aur phone par ntfy alerts bhejta hai.

Robot kya kya karta hai:

| Waqt (PKT) | Kaam |
|---|---|
| 8:30 se market khulne tak | Pre-market brief, raat ki news ka asar |
| Market time (har ~10 min) | Live prices, breakout forming alerts, holdings ke sell alerts, pump warning, har ghante Market Pulse |
| Market band hote hi | Closing report, naye swing signals, intraday setups (test mode), signal report update, results ke alerts |
| 6:15 PM ke baad | NCCPL FIPI/LIPI (bade institutions ki buying/selling, sector-wise) |
| 8:30 PM ke baad | Kal ka plan: teen scenarios, sectors, watchlist, aap ki holdings ke liye notes |
| Raat bhar (har ghanta) | News scan aur asar, bari khabar par alert |
| Hafta (Saturday) | Hafte ka review |
| Itwar (Sunday) | Poori price history dobara download (bonus/split theek karne ke liye) |

---

## Setup (sirf ek dafa, ~20 minute)

### 1) GitHub repo
1. GitHub par naya **public** repo banayen, naam `phoenix`.
2. Is zip ki saari files usi folder structure ke saath upload karein:
   - **Computer se:** repo kholein › *Add file › Upload files* › zip khol kar saare folders drag karein.
   - **Phone se:** folder upload mushkil hota hai. Har file ke liye *Add file › Create new file* karein, naam mein poora rasta likhein (misal: `.github/workflows/phoenix.yml`), aur file ka text paste karein.
3. `data/` folder khali (sirf `.gitkeep`) hona chahiye. Robot khud bharega.

### 2) GitHub settings
- **Settings › Pages:** Source = *Deploy from a branch*, Branch = `main`, folder = `/ (root)`. App ka link hoga `https://<aap-ka-username>.github.io/phoenix/`
- **Settings › Actions › General › Workflow permissions:** *Read and write permissions* select karein, phir Save.

### 3) Secrets (Settings › Secrets and variables › Actions › New repository secret)

| Naam | Kya daalna hai | Zaroori? |
|---|---|---|
| `NTFY_TOPIC` | Koi lamba, unique naam, jaise `phoenix-zaidi-7391`. Yahi naam ntfy app mein subscribe karein. | ✅ Alerts ke liye |
| `GEMINI_API_KEY` | aistudio.google.com se free API key | ✅ AI reports ke liye (bina key ke bhi robot chalta hai, AI ki jagah saada khulasa likhta hai) |
| `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID` | Wahi Firebase project jo Metal Guardian mein hai | Holdings sync ke liye (option A) |
| `PHOENIX_EMAIL`, `PHOENIX_PASSWORD` | Wahi email/password jis se app mein login karenge | Option A ke saath |
| `PHOENIX_HOLDINGS` | App › Settings › "JSON copy karo" ka text | Option B (agar Firebase nahi) |

**Variables tab** (Secrets ke saath wala tab):
- `APP_URL` = `https://<username>.github.io/phoenix/`. Alert dabane par app khulegi.
- `GEMINI_MODEL`: optional, khali chhorein.
- `POLICY_RATE`: abhi 12. SBP rate badle to yahan badlein.

### 4) Firebase (option A, behtar)
1. `assets/config.js` mein Metal Guardian wala Firebase web config paste karein (`apiKey`, `authDomain`, `projectId`, `appId`).
2. Firebase console › Firestore › Rules mein yeh block add karein, phir Publish:
   ```
   match /phoenix/{uid} {
     allow read, write: if request.auth != null && request.auth.uid == uid;
   }
   ```
3. Authentication › Settings › Authorized domains mein `<username>.github.io` hona chahiye (Metal Guardian ki wajah se shayad pehle se hai).
4. App › Settings mein login karein. Holdings phone, tablet aur robot teeno mein ek jaisi ho jayengi.

### 5) Pehli dafa robot chalayen
Actions tab › **Phoenix robot** › *Run workflow* › jobs mein `bootstrap` likhein › Run.
- Pehli dafa ~10–15 minute lagenge, kyunke ~300 shares ki history download hoti hai.
- Is ke baad robot khud chalta rahega.

### 6) Phone
- **ntfy** app (Play Store) › Subscribe › wahi `NTFY_TOPIC`.
- App ka link Chrome mein kholein › menu › *Add to Home screen*.
- App › Settings mein Gemini key daalein (AI chat aur Analyse button ke liye; key sirf phone mein save hoti hai).

---

## Imandari ki baatein (zaroor parhein)
- **Swing breakout:** backtest (40 shares, 2016–2026, kharche ke baad) mein ~46% win aur +1.23% fi trade raha. Badhat kamzor hai, guarantee nahi.
- **Intraday:** backtest mein kharche ke baad loss tha, is liye **Test Mode** mein hai. Alerts by default band hain. Signal report mein live record dekh kar faisla karein.
- **Long-term score:** P/E, dividend yield, market cap, valuation, trend aur sector flow par mabni hai. Purani balance sheets free nahi milti, is liye is ka purana backtest nahi hua. Live record banta rahega.
- **Fair value** teen tareeqon ka andaza hai (sector P/E, dividend model, 200-din average). Yeh pakki qeemat nahi.
- **Institutions ka data** (NCCPL) sector level par hota hai aur rozana shaam ko aata hai. Kisi company ya institution ka naam aur real-time price public nahi hota.
- **"Kal kya hoga"** sirf imkaan hai. App har plan ka natija record karti hai (Night Desk aur Signal report mein accuracy).
- **GitHub ka free robot** kabhi kabhi 5–15 minute late chalta hai. Is liye seconds wali scalping ke liye yeh munasib nahi.
- **Data PSX ke public portal se** aata hai, jo sirf personal use ke liye hai. App ko public mein bechna ho to PSX se data license lena hoga.
- Yeh analysis tool hai, financial advice nahi. Faisla hamesha aap ka hai.

## Masle aur hal
- **App mein "intezar" likha aa raha hai:** Actions tab mein dekhein ke robot chala ya nahi (laal ❌ ho to us run par click karke error dekhein).
- **Alerts nahi aa rahe:** `NTFY_TOPIC` secret aur ntfy app ka topic bilkul ek jaise hone chahiye. App › Settings mein alert level check karein.
- **PSX ne website badal di aur data nahi aa raha:** `robot/requirements.txt` mein `psxdata` ka version naya karein.
- **60 din tak repo mein koi activity na ho** to GitHub scheduled robot band kar deta hai. Robot khud har din commit karta hai, is liye aam taur par band nahi hoga. Agar ho jaye to Actions tab mein *Enable* dabayen.
- **Market timings** (Ramzan waghera) `robot/phoenix.py` mein `SESSIONS` par badal sakte hain.

## 📱 Android APK
`android/` folder mein Phoenix ki Android app hai. Is mein kuch bhi badle to GitHub khud nayi APK bana kar `apk/Phoenix.apk` mein rakh deta hai.
Download link: https://syedrahatalizaidi09-maker.github.io/phoenix/apk/Phoenix.apk


## 🆕 Phoenix v2 (Dec 2026)
- **Live Engine** (`.github/workflows/live.yml`): market time mein har ~1 minute prices + KSE-100/KSE-30/KMI-30/All Share. App har 30 second `live` branch se parhti hai. 🟢 LIVE / 🟡 / 🔴 nishan.
- **Opportunity Center, Screener 2.0, Stock page 2.0** (company description, numbers, timeline), **Dividend Desk**, **Recovery Desk**, **Momentum Burst**, **Active Trades + Journal**, **Export/Backup**, mobile Back button.
- **Login (Firebase)**: phone + tablet ek jaisa data; robot holdings/trades khud cloud se parhta hai.

### Login ke liye 3 kaam (ek dafa)
1. **Firestore rules** (Firebase console › Firestore Database › Rules) mein `match /databases/{database}/documents {` ke andar yeh add karke **Publish**:
   ```
   match /phoenix/{uid} {
     allow read, write: if request.auth != null && request.auth.uid == uid;
   }
   ```
2. **Authentication › Sign-in method** mein **Email/Password** enabled ho, aur **Settings › Authorized domains** mein `syedrahatalizaidi09-maker.github.io` ho.
3. GitHub secrets: `FIREBASE_API_KEY` (config wala apiKey), `FIREBASE_PROJECT_ID` = `metal-guardian`, `PHOENIX_EMAIL`, `PHOENIX_PASSWORD` (wahi jo app mein banaya). Phir `PHOENIX_HOLDINGS` secret ki zaroorat nahi.


## 🆕 Phoenix v3 (22 Dec 2026)
- Naya interface (Investify jaisa look + Vtrade jaisa data): **Home · Market · Mauqe · Portfolio · Stocks**
- **Stocks (market watch):** har share ki price, change, High/Low, Volume, LDCP, **Upper/Lower lock**, Bid/Ask; index/sector/sort filters (Upper Lock, Lower Lock, Gainers…)
- **Market:** KSE-100 ka din ka chart, KSE30/All Share/KMI30 (High/Low), Top movers + lock lists, breadth, FIPI/LIPI, **Fear & Greed**
- **Portfolio:** Day's P&L, Total P&L, summary (Holding/History/Cash), har share ka card + SELL + "Kya karun?"
- **Impact Desk:** news, maeeshat ka data, events, results, mergers → kis sector/share par ⬆/⬇ aur kyun (AI summary + aap ki holdings par asar)
- **Announcements timeline**, **FIPI/LIPI** (Day/Week/Month, client-wise, 15 din), **Phoenix Fear & Greed** (7 wajahein, 1 saal ka chart)
