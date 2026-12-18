# Search Console ko system se jodna (Google Sheet ke Apps Script se, ~5 minute)

Robot email (service account) ki zaroorat nahi. Google Sheet ka Apps Script aapke apne Gmail se chalta hai, aur aapke Gmail
ke paas Search Console pehle se hai. Wahi data padh kar GitHub ko dega. GitHub secrets (SHEET_IMPORT_URL / TOKEN) pehle se
lage hain, kuch naya secret nahi chahiye.

Iske baad har Monday "Search Console report" Action asli Google data likhega: out/amex/GSC.md, out/drs/GSC.md,
out/storagewale-gurgaon/GSC.md (queries, clicks, impressions, position, page 1 ke paas wali searches, har page index hua ya nahi).

## Steps
1. GBP Google Sheet kholo > **Extensions > Apps Script**.
2. Editor mein purane code mein upar `const TOKEN = '....';` wali line ki value **copy karke kahin rakh lo** (Notepad).
3. Poora purana code hata kar naya code paste karo: github.com/DRSGURGAON/seo > apps-script/sheet-import.gs > Raw > sab copy.
4. `const TOKEN = 'PASTE_TOKEN_HERE';` mein `PASTE_TOKEN_HERE` ki jagah step 2 wala token wapas daalo. **Save** (Ctrl+S).
5. Left side **Services (+)** > list mein **Google Search Console API** > **Add**.
6. Upar function dropdown mein **gscTest** chuno > **Run** > permission maangega > apna Gmail > Advanced > "Go to ... (unsafe)" > **Allow**.
   Neeche Execution log mein teeno sites ke naam (sc-domain:... ya https://...) dikhne chahiye.
7. **Deploy > Manage deployments** > purani deployment par pencil (Edit) > Version: **New version** > **Deploy**.
   (URL wahi rehta hai, isliye GitHub mein kuch nahi badalna.)
8. GitHub: github.com/DRSGURGAON/seo > Actions > **Search Console report** > Run workflow. Green tick aaye to Claude ko bolo "GSC report dekho".

Note: Search Console mein jo site aapke Gmail par nahi hai, woh report mein nahi aayegi (log mein warning). Pehle use
search.google.com/search-console mein Add property karke verify karo.

## Pehle wala robot email (service account) raasta
Zaroorat nahi. Google Cloud mein bana project `seo-reports` chahein to delete kar do; agar uski JSON key download hui thi to
woh file bhi delete kar do.
