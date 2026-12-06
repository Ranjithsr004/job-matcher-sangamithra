# Daily SAP Support Job Matcher

Fetches SAP support, SAP C4C, SAP Business ByDesign, SAP ABAP, and application-support jobs posted in the last 48 hours, scores them against
`profile.json` (70% skills, 15% experience, 10% location, 5% education), appends new
rows to `data/jobs.xlsx`, and sends the workbook to Telegram every day at 6 PM IST.

## Sources

| Source | Cost | Works from |
|---|---|---|
| **LinkedIn** guest job API (direct) | Free, no key | Anywhere; rate-limited on some networks |
| **Apify Google Search Scraper** (web search) | Free Apify plan includes $5/month | Anywhere, including GitHub Actions |
| **Apify LinkedIn Jobs Scraper** (fallback) | Free Apify plan includes $5/month | Anywhere, including GitHub Actions |
| Telegram Bot API | Free | Anywhere |

The default run tries LinkedIn's public guest API first. It then always adds the Apify
LinkedIn scraper and the Apify Google Search Scraper (when `APIFY_TOKEN` is set), because
direct LinkedIn is usually throttled after a few pages. The Google scraper discovers job
postings on LinkedIn and company career sites (Greenhouse, Lever, Ashby, Workday,
SmartRecruiters, iCIMS, and similar), then opens each posting and reads its
`JobPosting` JSON-LD (Greenhouse postings use their public JSON API).

Typical Apify usage is about **$3-$4 per month** for 16 web-search queries x 2 pages a day
(Google Search Scraper is $1.80 per 1,000 result pages) plus the LinkedIn scraper. That
fits inside the free $5 monthly credit. Without `APIFY_TOKEN`, the run falls back to
direct LinkedIn only and usually finds just a couple of jobs from a cloud IP.

## Two ways to run

| Mode | Sources | PC needed at 6 PM? |
|---|---|---|
| **GitHub-hosted** (default) | Direct LinkedIn + Apify LinkedIn + Apify web search | No |
| **Self-hosted runner** | Same sources from your home IP | Yes, PC online |

Both modes use the same workflow and send the Excel file to Telegram.

## 1. Install and test locally

```powershell
cd "D:\OpenCode AI\job-matcher-sangamithra"
npm install
```

Quick web-search test (needs an Apify token):

```powershell
$env:APIFY_TOKEN="apify_api_..."
$env:JOB_SOURCE="web"
npm run dry -- --max-details=3
```

Direct-LinkedIn test (no token needed):

```powershell
$env:JOB_SOURCE="linkedin"
npm run dry -- --max-details=3
```

Full local run (direct LinkedIn + Apify web search):

```powershell
$env:APIFY_TOKEN="apify_api_..."
npm start
```

Output:

- `data/jobs.xlsx` Ã¢â‚¬â€ full workbook, new rows appended each run
- `data/jobs.csv` Ã¢â‚¬â€ same data as CSV
- `data/daily/jobs-YYYY-MM-DD.xlsx` - all jobs posted in the last 48 hours (sent to Telegram)
- `data/seen.json` Ã¢â‚¬â€ job IDs already processed
- `data/last-run.json` Ã¢â‚¬â€ summary used by the Telegram caption
- `data/logs/YYYY-MM-DD.log` Ã¢â‚¬â€ run log

This project is seeded with the previous job history (no previous job history).

### Seed from an existing CSV

```powershell
node index.js --import-csv="C:\path\to\jobs.csv"
```

## 2. Create the Telegram bot

1. Message **@BotFather** Ã¢â€ â€™ `/newbot` Ã¢â€ â€™ copy the token.
2. Send your bot any message.
3. Open this URL (replace `<TOKEN>`):

   ```text
   https://api.telegram.org/bot<TOKEN>/getUpdates
   ```

   Copy `chat.id`. For a group, add the bot, send a message there, and use the negative
   ID (e.g. `-1001234567890`). For a channel, add the bot as admin and use
   `@yourchannel`.

## 3. Create an Apify account and token

1. Sign up at <https://console.apify.com/sign-up> (the Free plan includes $5/month).
2. Open **Settings Ã¢â€ â€™ Integrations Ã¢â€ â€™ API tokens** and copy the personal token
   (`apify_api_...`).
3. Keep it as `APIFY_TOKEN`; do not commit it to the repo.

The free plan is enough for this project. If the credit runs out, the Apify sources are
skipped with a log message and the run still writes the Excel file from direct LinkedIn.

## 4. Push to GitHub and add secrets

```powershell
cd "D:\OpenCode AI\job-matcher-sangamithra"
git branch -M main
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

In the repo: **Settings Ã¢â€ â€™ Secrets and variables Ã¢â€ â€™ Actions**

> Use a **private** repository: the workflow commits `data/jobs.xlsx` (your job-search
> history) back to the repo after every run.

**Secrets** (required):

| Secret | Value |
|---|---|
| `TELEGRAM_BOT_TOKEN` | BotFather token |
| `TELEGRAM_CHAT_ID` | Numeric chat ID |
| `APIFY_TOKEN` | Apify personal API token |

That is all the default GitHub-hosted mode needs.

> **`APIFY_TOKEN` matters.** Without it, the cloud runner only has direct LinkedIn, which
> GitHub's IPs usually throttle after 1-2 jobs. That is the main reason a run can produce
> only two rows. Add the token and the run also uses the Apify LinkedIn scraper and web
> search.

The workflow runs at:

```yaml
schedule:
  - cron: '30 12 * * *'   # 12:30 UTC = 18:00 IST
```

Test with **Actions -> Daily SAP support job matcher -> Run workflow**.

### What arrives in Telegram

`telegram.js` sends `data/daily/jobs-YYYY-MM-DD.xlsx` with a caption like:

```text
Daily SAP Support Job Matches
2026-12-06 Ã‚Â· 4 new Ã‚Â· 18 in last 48h
1. Example Enterprise Services - SAP C4C / Business ByDesign Support Engineer (91)
2. Beta Corp Ã¢â‚¬â€ Software Engineer (84)
```

The attached file is rebuilt from the master workbook on every run and contains **every
job posted inside the last 48 hours**, not only the rows added that day. If no job falls
inside the window, it sends the full `data/jobs.xlsx` instead.

## 5. Optional: self-hosted runner

A runner on your home PC is useful when LinkedIn blocks GitHub's cloud IPs. The Apify
web-search source works either way.

1. GitHub repo Ã¢â€ â€™ **Settings Ã¢â€ â€™ Actions Ã¢â€ â€™ Runners Ã¢â€ â€™ New self-hosted runner**.
2. Choose **Windows** and run the download/configure commands GitHub shows. It looks
   like:

   ```powershell
   mkdir C:\actions-runner; cd C:\actions-runner
   # download and extract the runner zip as shown by GitHub
   .\config.cmd --url https://github.com/<your-user>/<your-repo> --token <RUNNER_TOKEN>
   .\run.cmd
   ```

3. To keep it running after logout, install it as a service:

   ```powershell
   .\svc.cmd install
   .\svc.cmd start
   ```

4. In the repo, go to **Settings Ã¢â€ â€™ Secrets and variables Ã¢â€ â€™ Actions Ã¢â€ â€™ Variables** and
   add:

   | Variable | Value |
   |---|---|
   | `RUNNER_LABELS` | `["self-hosted","Windows","X64"]` |
   | `JOB_SOURCE` | `both` |

5. Run the workflow again. It will now execute on your PC, fetch **LinkedIn + Apify web
   search**, commit the updated history back to the repo, and send the Excel file to
   Telegram.

The workflow uses `runs-on: ${{ fromJSON(vars.RUNNER_LABELS || '["ubuntu-latest"]') }}`,
so removing `RUNNER_LABELS` switches it back to the GitHub-hosted runner.

If the PC is off at 6 PM, the job stays queued and starts when the runner comes online,
subject to GitHub's queue timeout.

## 6. Configure

### `config.json`

- `source` Ã¢â‚¬â€ `"both"` (default, direct LinkedIn + Apify LinkedIn + Apify web search),
  `"linkedin"`, `"web"`, or `"apify"` (Apify LinkedIn + Apify web search)
- `linkedinPagesPerQuery` Ã¢â‚¬â€ guest-API pages per role/location (10 cards each, default 2)
- `remoteSearch` Ã¢â‚¬â€ also search LinkedIn with the remote-work filter (`f_WT=2`)
- `remoteLocation` Ã¢â‚¬â€ location used for the remote search (default `"India"`)
- `apify.token` Ã¢â‚¬â€ leave empty; use the `APIFY_TOKEN` environment variable or secret
- `apify.linkedinActor` Ã¢â‚¬â€ default `cheap_scraper/linkedin-job-scraper`
- `apify.googleActor` Ã¢â‚¬â€ default `apify/google-search-scraper`
- `apify.maxItems` Ã¢â‚¬â€ cap on LinkedIn jobs requested per run (default 80)
- `apify.maxChargeUsdPerRun` Ã¢â‚¬â€ hard Apify cost cap per actor run (default 1.5)
- `apify.webQueries` Ã¢â‚¬â€ Google queries used to discover job pages
- `apify.webMaxPagesPerQuery` Ã¢â‚¬â€ Google result pages per query (default 2)
- `apify.minDirectJobsBeforeApify` Ã¢â‚¬â€ in `linkedin` mode, add the Apify LinkedIn scraper when direct LinkedIn returns fewer than this (default 5)
- `maxDetailsPerRun` Ã¢â‚¬â€ cap on job pages opened per run (default 80)
- `postedWithinHours` Ã¢â‚¬â€ 48
- `maxExperienceYears` Ã¢â‚¬â€ skip roles asking for more than this
- `minMatchScore` Ã¢â‚¬â€ skip low-quality rows (default 50)
- `concurrency` / `requestDelayMs` Ã¢â‚¬â€ lower these if you see HTTP 429

Environment overrides:

- `JOB_SOURCE` Ã¢â‚¬â€ `both`, `linkedin`, `web`, or `apify`
- `APIFY_TOKEN` Ã¢â‚¬â€ Apify API token
- `POSTED_WITHIN_HOURS` Ã¢â‚¬â€ widen the window for testing (e.g. `720`)
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
- `SMTP_USER`, `SMTP_PASS` (optional email)

### `profile.json`

Update `skills`, `yearsExperience`, and `preferredLocation` when the resume changes.

`preferredLocation` is a list and drives the 10% location score:

```json
"preferredLocation": [
  "Remote",
  "Bengaluru",
  "Coimbatore",
  "Chennai",
  "Madurai",
  "Tamil Nadu"
]
```

- A named preferred city scores 100.
- `Tamil Nadu` alone scores 95.
- A remote or hybrid role scores 100/95 when `Remote` is in the list.
- Jobs outside the list are skipped by the location filter.

`Bangalore` is accepted as an alias for `Bengaluru`.

Search cards that name only `India` are kept as candidates when `Remote` is preferred; the final filter then keeps them only if the description says remote or hybrid. `remoteSearch` adds an `f_WT=2` LinkedIn pass for each role so remote roles actually show up. Cards from that pass are tagged remote even when they still print a city such as `Pune`, so they are not dropped by the location filter.

## 7. Optional: email the Excel file

```powershell
setx SMTP_USER "yourname@gmail.com"
setx SMTP_PASS "your-16-char-app-password"
```

Then set `email.enabled` to `true` in `config.json`. `setx` affects new processes only.

## 8. Deduplication and state

Three layers:

1. Job ID (`data/seen.json`) Ã¢â‚¬â€ every job whose detail page was processed
2. Job ID column in `data/jobs.xlsx` and `data/jobs.csv`
3. Company + normalised title fingerprint within a run

`seen.json` also records jobs that were fetched but skipped (low score, too old, or
short description), so they are not downloaded again every day. Delete `data/seen.json`
if you want to re-evaluate the whole backlog.

GitHub Actions commits `data/` after each run, so history and seen IDs survive between
runs. Do not run the local Task Scheduler and the GitHub workflow at the same time Ã¢â‚¬â€
they keep separate state and would produce duplicates.

## 9. Troubleshooting

**Only 1-2 jobs in the Excel** Ã¢â‚¬â€ `APIFY_TOKEN` is missing or not added as a repository
secret. Check the Actions log for `APIFY_TOKEN is not set`. Add the secret, then run the
workflow again.

**LinkedIn returns HTTP 999/429** Ã¢â‚¬â€ the IP is rate-limited. The run automatically adds
the Apify LinkedIn scraper and web search, so you still get an Excel file. Wait a few
hours, keep `concurrency` at `1`, raise `requestDelayMs`, and run once a day. A
self-hosted runner on a normal home connection is usually less restricted than a cloud IP.

**Apify 401 / "User was not found or authentication failed"** Ã¢â‚¬â€ the `APIFY_TOKEN` is
missing or wrong. Create a new token in the Apify console and update the secret.

**Apify credit exhausted** Ã¢â‚¬â€ the Free plan has $5/month. Reduce `apify.webQueries`, set
`apify.webMaxPagesPerQuery` to `1`, or rely on direct LinkedIn until the credit resets.

**Web search returns few jobs** Ã¢â‚¬â€ Google results vary by day. Add more queries to
`apify.webQueries`, or set `JOB_SOURCE=apify` to use the Apify LinkedIn scraper as well.

**Git push fails in Actions** Ã¢â‚¬â€ allow GitHub Actions to write to `main`
(Settings Ã¢â€ â€™ Actions Ã¢â€ â€™ General Ã¢â€ â€™ Workflow permissions), or use a personal access token.

**Telegram 401** Ã¢â‚¬â€ wrong bot token. **400 chat not found** Ã¢â‚¬â€ send the bot a message
first, or use the correct negative group ID.

## 10. Compliance note

LinkedIn's User Agreement does not permit automated scraping. The direct LinkedIn source
is used for personal job-search research at your own risk. The Apify actors access only
public job pages; review their terms and Apify's terms before enabling them. Keep request
rates low and personal.

