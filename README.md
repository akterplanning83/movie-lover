# Movie Trailer Auto-Post Bot

Ei bot ta har 6 ghonta por TMDB theke notun movie trailer khuje apnar Blogger blog e **nije thekei post** kore dey. Apnake kichu korte hobe na — ekbar setup korlei site cholbe.

**Kivabe kaj kore (sangkhepe):**
1. TMDB theke Trending + Upcoming + Now Playing movie r list ney (Hollywood + Bollywood + Bangla)
2. Prottek movie r YouTube trailer khuje (official trailer age)
3. Age post kora movie bad dey (`state/posted.json` e mone rakhe)
4. Blogger API diye post banay — poster, golpo, release date, rating, ar YouTube trailer embed soho

**Khoroch: ৳0.** TMDB API free, Blogger free, GitHub Actions free. Kono server kinte hobe na.

---

## Setup — step by step (ekbar e korte hobe)

### Step 1 — TMDB free API key nin (5 minute)

1. [themoviedb.org](https://www.themoviedb.org) e account khulun (free).
2. Profile picture → **Settings** → **API** e jan.
3. **Request an API Key** → **Developer** select korun → form ta puron korun (Website URL e apnar blog er link dilei hobe, Application Summary te likhun "Personal movie trailer blog").
4. Submit korar por **API Key (v3 auth)** ta copy kore rakhun — eta `TMDB_API_KEY`.

> Key ta kauke diben na, kothao public jaygay post korben na.

### Step 2 — Blogger blog banan

1. [blogger.com](https://www.blogger.com) e jan, **Create New Blog** e click korun.
2. Title din — jemon **Movie Trailers** — ar ekta address beche nin (jemon `movietrailersbd.blogspot.com`).
3. Blog toiri hole **Theme** e giye `movie-trailer-blogger-theme.xml` ta install korun (pasher `movie-trailer-blogger-install.md` file e guide ache).

**Blog ID kothay paben:** Blogger dashboard khola thakle browser er address bar e `blogID=...` lekha thakbe — oi number tai `BLOGGER_BLOG_ID`. Na pele: Settings → ... blog er URL er `blogID` parameter ta dekhun.

### Step 3 — Google Cloud e Blogger API v3 chalu korun (free)

1. [Google Cloud Console](https://console.cloud.google.com) e jan, apnar Google account diye login korun.
2. Uporer dike **Select a project** → **New Project** → nam din jemon `movie-trailer-bot` → **Create**.
3. Left menu → **APIs & Services** → **Library** → khujun `Blogger API` → khule **Enable** e click korun.

### Step 4 — OAuth client banan ar refresh token nin (sobcheye guruttopurno step)

Bot ta apnar hoye Blogger e post korbe — tar jonno Google er onumoti (refresh token) lagbe. Token ta **ekbari** nite hoy.

1. Cloud Console e **APIs & Services → Credentials** e jan.
2. **Create Credentials → OAuth client ID** e click korun.
3. Application type: **Desktop app** select korun, nam din `trailer-bot`, **Create** korun.
4. **Client ID** ar **Client Secret** — dutoi copy kore rakhun. Egulo `BLOGGER_CLIENT_ID` ar `BLOGGER_CLIENT_SECRET`.
5. Ekhon [Google OAuth Playground](https://developers.google.com/oauthplayground/) khulun.
6. Dan diker gear icon (⚙️) e click korun → **Use your own OAuth credentials** e tick din → apnar Client ID ar Client Secret bosan → **Close**.
7. Bam diker list theke **Blogger API v3** khujun → `https://www.googleapis.com/auth/blogger` e tick din → **Authorize APIs** e click korun.
8. Apnar Google account select korun (je account e blog ta ache) → **Allow** korun.
9. **Exchange authorization code for tokens** e click korun.
10. Dan dike **Refresh token** ta dekhabe — eta copy kore rakhun. Eta `BLOGGER_REFRESH_TOKEN`.

> Refresh token ta password er moto gopon rakhben — kauke diben na, screenshot e dekhiye post korben na.

### Step 5 — GitHub repo banan ar secret gulo bosan

1. [github.com](https://github.com) e giye **New repository** banan — nam jemon `movie-trailer-bot`, **Public** ba **Private** — jekono ekta (Private rakhlei valo).
2. Repo r **Settings → Secrets and variables → Actions → New repository secret** e giye ei 5 ta secret ekta ekta kore bosan:

| Secret er nam | Ki bosaben |
|---|---|
| `TMDB_API_KEY` | Step 1 er TMDB API key |
| `BLOGGER_BLOG_ID` | Step 2 er blog ID (number) |
| `BLOGGER_CLIENT_ID` | Step 4 er Client ID |
| `BLOGGER_CLIENT_SECRET` | Step 4 er Client Secret |
| `BLOGGER_REFRESH_TOKEN` | Step 4 er Refresh token |

3. `movie-trailer-bot` folder ta (bot.js, config.json, state, .github soho) GitHub repo te push korun:

```bash
git clone https://github.com/APNAR-USERNAME/movie-trailer-bot.git
cd movie-trailer-bot
# ei folder er sob file ekhane copy korun
git add .
git commit -m "add trailer bot"
git push
```

### Step 6 — Bot ta test korun

1. GitHub repo te **Actions** tab e jan — workflow ta dekhte paben (**Auto-post movie trailers**). Prothom bar **Enable workflows** chaile enable korun.
2. Workflow ta khule **Run workflow** → **Run workflow** e click korun.
3. 1-2 minute wait korun, tarpor run ta khule log dekhun — `Published: ...` lekha ashle bujhben post hoyeche.
4. Blogger blog ta khule dekhun — prothom trailer post ta chole eseche kina.

Bas! Erpor theke bot ta **har 6 ghonta por nije thekei** cholbe (00:00, 06:00, 12:00, 18:00 UTC). Kichu korte hobe na.

---

## config.json — ki bodlano jay

```json
{
  "languages": ["en-US", "hi-IN", "bn"],
  "regions": ["US", "IN", "BD"],
  "maxPostsPerRun": 5,
  "checkTrending": true,
  "checkUpcoming": true,
  "checkNowPlaying": true,
  "minVoteCount": 0
}
```

| Setting | Ki kore |
|---|---|
| `languages` / `regions` | Kon bhasha / desh er movie khujbe. `bn` + `BD` mane Bangla movie. Sudhu Hollywood chaile `languages` e `["en-US"]` ar `regions` e `["US"]` rakhun. |
| `maxPostsPerRun` | Ekbar run e sorbochcho koyta notun post korbe (default `5`). Beshi post chaile `10` korun. |
| `checkTrending` / `checkUpcoming` / `checkNowPlaying` | Konta theke khujbe — `false` korle oi source ta bondho. |
| `minVoteCount` | Koto vote er niche movie post hobe na. `0` mane sob. `100` korle sudhu ektu porichito movie gulo post hobe. |

Bodlanor por GitHub e push korlei porer run theke notun setting cholbe.

## Kivabe bujhben bot ta cholche

- GitHub repo → **Actions** tab e har 6 ghonta por ekta kore run dekhabe (sobuj tick = thik ache).
- Run er log e dekhabe: koto candidate pelam, koyta notun, koyta publish holo.
- `state/posted.json` file ta prottek publish er por update hoy — ekhane age post kora movie r TMDB ID gulo thake. Tai ek movie duibar post hoy na.
- Post gulo Blogger dashboard → **Posts** eo dekhte paben.

## Somossa hole

- **Run fail holo, log e "Missing required environment variable":** Step 5 er 5 ta secret er nam hubuhu milche kina check korun (banan, boro/choto hater okkhor soho).
- **"Token exchange failed":** Refresh token ta vul ba expire hoye geche — Step 4 abar korun (Playground theke notun refresh token nin, secret ta update korun).
- **"HTTP 403" Blogger post e:** Blogger API enable kora ache kina (Step 3) ar refresh token ta oi blog er malik er account er kina check korun.
- **"HTTP 401" TMDB te:** TMDB API key ta vul — Step 1 er key ta abar copy kore secret e bosan.
- **Kono post hochhe na, kintu run sobuj:** hoyto notun trailer nei, ba sob movie agei post kora hoye geche. Log e `notun: 0` dekhle etai karon. Notun trailer aslei porer run e post hobe.
- **Refresh token expire:** 6 mash bot na cholle Google refresh token ta batil kore dite pare. Tokhon Step 4 abar kore notun token bosan.

---

## Limits — sotti kotha

- **Trailer kokhono re-upload kora hoy na.** Bot sudhu official YouTube trailer **embed** kore. Onner video nijer channel e upload korle copyright strike khaben — tai bot ta seta korei na.
- **Second e second e na, 6 ghonta por por.** Trailer YouTube e asar sathe sathe post hobe na — bot 6 ghonta por por check kore, prothom check e jeta TMDB te dekhbe setai post korbe. Tai trailer asar koyek ghonta pore post hote pare.
- **TMDB r upor nirbhor.** Trailer er khobor TMDB te na asle bot jante parbe na. Boro movie r trailer sadharonoto release er din e TMDB te chole ase.
- **Blogger API quota ache.** Dine onek post korle limit lagte pare — `maxPostsPerRun: 5` ar 6 ghonta por por run ei limit er onek niche.
- **Refresh token 6 mash na cholle expire hote pare.** Bot niyomito cholle kono somossa nei.
- **TMDB attribution dite hoy.** Bot er post e ar theme er footer e TMDB r credit lekha ache — eta TMDB er niyom, soraben na.
- **Theme ar bot alada.** Theme sudhu site er design; auto-post er kaj bot er. Theme install na korle bot post korleo site ta sundor dekhabe na — dutoi lagbe.
