# Search Console ko system se jodna (one time, ~10 minute)

Iske baad har Monday "Search Console report" Action Google ka asli data padhega: kaunsi search par kaunsa page dikhta hai,
kitni baar (impressions), kitne click, kaunsi position, aur har sitemap page index hua ya nahi (Google ka apna verdict).
Report: out/amex/GSC.md, out/drs/GSC.md, out/storagewale-gurgaon/GSC.md.

Key kabhi chat mein paste mat karna. Woh sirf GitHub secret mein jayegi (step 4).

## 0. Pehle check: teeno sites Search Console mein hain?
search.google.com/search-console kholo (apne Gmail se). Left upar property list mein ye 3 dikhni chahiye:
americanpackersncr.in, defencerelocationservices.in, storagewale.com.
Koi nahi hai to "Add property" > Domain > domain naam > jo DNS TXT record dikhe use Hostinger > Domains > DNS mein add karo > Verify.

## 1. Google Cloud project + API on
1. console.cloud.google.com kholo (same Gmail). Upar project chooser > New project > naam `seo-reports` > Create.
2. Upar search box mein "Google Search Console API" likho > open > **Enable**.

## 2. Service account banao (ek robot email)
1. Menu > IAM & Admin > **Service Accounts** > **Create service account**.
2. Naam: `gsc-reader` > Create and continue > Role kuch mat chuno > Continue > **Done**.
3. List mein `gsc-reader@seo-reports-....iam.gserviceaccount.com` dikhega. Ye email copy kar lo (step 3 mein chahiye).
4. Us service account par click > **Keys** tab > Add key > Create new key > **JSON** > Create. Ek .json file download hogi.
   (Agar "key creation is disabled" aaye to batana, uska alag tarika hai.)

## 3. Teeno sites par robot ko access do
Search Console > property chuno > **Settings** > **Users and permissions** > **Add user** >
email = step 2 wala service account email, Permission = **Restricted** > Add.
Ye teeno properties ke liye karo (AmEx, DRS, StorageWale).

## 4. Key GitHub mein daalo (secret)
1. github.com/DRSGURGAON/seo > **Settings** > Secrets and variables > **Actions** > **New repository secret**.
2. Name: `GSC_SERVICE_ACCOUNT_JSON`
3. Secret: download hui .json file Notepad mein kholo, poora text copy karke yahan paste > Add secret.
4. Ab .json file computer se delete kar do.

## 5. Chala ke dekho
github.com/DRSGURGAON/seo > Actions > **Search Console report** > Run workflow.
2-3 minute baad green tick aaye to Claude ko bolo "GSC report dekho". Red aaye to Claude ko bolo, woh log padh lega.
