# Student register, course emails and attendance (Google Sheet + script)

```
Meet your Swara form ──► script ──► "Meet your Swara" tab ──► Day 0 email at once
Every morning (6 am IST) ──► sendDailyLessons() ──► the next lesson, only once the previous one was opened
                                                   (one reminder after 2 unopened mornings, then it waits)
Email link ──► website lesson page (/learn/?d=3&t=CODE) ──► script ticks "Day 3" + "Attendance" log
Foundation / Practice forms ──► their own tabs ──► acknowledgement email (+ eligibility check for practice)
Unsubscribe link in every email ──► script ──► status "Unsubscribed" + "Unsubscribed" tab
Every morning (8 am IST) ──► dailyDigest() ──► one email to NOTIFY_EMAIL: new sign-ups and what needs action
Every night (3 am IST) ──► dailyCleanup() ──► retention rules (Privacy policy, section 7)
"Calendar" tab ──► script (?calendar=1) ──► Calendar page and Home page (only the 8 calendar columns)
```

Do everything signed in as **swarodayashiva@gmail.com**, with two-step sign-in on.

## 1. Sheet and script (about 20 minutes)

1. Create a Google Sheet **Shiva Swarodaya · Students**. Keep it private. **File → Settings → Time zone: (GMT+05:30) India Standard Time.**
2. **Extensions → Apps Script.** Delete what is there, paste all of `Code.gs`, save.
3. **Project Settings (gear) → Script properties → Add:**
   | Property | Value now |
   |---|---|
   | `SENDER_EMAIL` | swarodayashiva@gmail.com |
   | `SENDER_NAME` | Ma Shakti Devpriya · Shiva Swarodaya |
   | `SEND_VIA` | gmail |
   | `SITE_URL` | the website address, e.g. https://shivaswarodaya.com (for the review site: https://ashishanant108.github.io/shivaswarodaya-site) |
   | `NOTIFY_EMAIL` | swarodayashiva@gmail.com |
4. Choose **setup** in the function list at the top and press **Run** (allow the permissions). This creates all the tabs, fills a template in **Lessons**, and schedules the morning emails and the nightly clean-up.
5. **Deploy → New deployment → Web app.** Execute as: *Me*. Who has access: *Anyone*. Copy the **Web app URL** and send it to Claude (it goes into `formEndpoint` in `src/data/site.ts`).

After changing the script later:
1. Paste the new `Code.gs` over the old one and save.
2. Run **setup** once more. It keeps all data and only adds what is new (for example the daily digest schedule).
3. **Deploy → Manage deployments → pencil (Edit) → Version: New version → Deploy**, so the web app URL stays the same.

**Daily digest.** Every morning at 8 am IST the script checks the register and emails NOTIFY_EMAIL **only when there is something to report**. The subject says which:
- `ERROR: 1 problem · …`: an email failed, the daily sending limit was reached, or a form could not be saved. The details are at the top of the email.
- `Action needed: 3 · …`: practice requests to check, Foundation students waiting for a payment link, messages not yet marked *Replied*. These repeat each morning until they are dealt with.
- `No action needed · 4 new · …`: new registrations, messages or unsubscribes, nothing to do.
- On quiet days nothing is sent, except on Mondays: `No action needed · all quiet this week`, so you know it is still running.

Setup reminders (Lessons tab gaps, an empty Calendar) are listed in the email but never trigger one on their own. To stop the digest, add the script property `DIGEST` = `off`. Google also emails the account directly if a scheduled run fails.

## 2. The Lessons tab (Ma's team)

One row per day, Day 0 to Day 7:

| Column | What to put |
|---|---|
| Subject | The email subject, e.g. "Meet your Swara · Day 3: Ida and Pingala" |
| Message | A few lines for the email and the lesson page (blank lines make paragraphs) |
| YouTube link | The **Unlisted** video's link |
| Practice | The day's practice, shown under the video |

Changes apply to the next emails and to the lesson pages straight away. The lesson page shows the video inside the website (YouTube's privacy-enhanced player).

## 3. The Calendar tab (Ma's team)

One row per event or weekly session. `setup` adds two sample practice-session rows with *Show* = No; edit them and set *Show* to Yes (or leave it empty) to publish.

| Column | What to put |
|---|---|
| Date | A date for a one-off event (a batch start, the retreat). Leave empty for a weekly session |
| Time | e.g. "7 pm IST", or for weekly sessions "Every Sunday, 7 pm IST" |
| Title | e.g. "Weekly practice session, batch 1" |
| Type | Practice session · Course · Retreat · Talk |
| Mode | Online, or In person (retreat only) |
| Link | Optional public page link. **Never a paid Zoom link**: members get that by email |
| Notes | One short line |
| Show | No hides the row |

The site shows changes within about 5 minutes. Past dates drop off by themselves. Only these columns leave the Sheet; the student tabs are never exposed.

## 4. Switching to the domain email later

When namaste@shivaswarodaya.com (or similar) exists:

- **Recommended:** authenticate the domain in Brevo, add the address as a Brevo sender, create a Brevo API key, then set `SEND_VIA` = `brevo`, `BREVO_API_KEY` = the key, `SENDER_EMAIL` = the new address. Brevo free: 300 emails a day.
- **Or stay on Gmail:** add the address in Gmail → Settings → Accounts → *Send mail as*, then set `SENDER_EMAIL` to it. Gmail sends about 100 emails a day from a script.

No code changes either way.

## 5. Practice sessions: book codes (optional)

For automatic eligibility, print one code per copy of Swara Vigyaan and list the codes in the **Book codes** tab (one per row, column A). A matching code is accepted once and marked with the student's email. Anything else (an order number, say) is marked "To check" and you get an email to verify it.

## 6. What the team does by hand (for now)

- **Foundation course:** set *Payment* to `Paid` (and the reference) when paid; tick sessions attended; set *Completed* to `Yes`. Completed students are then accepted automatically for the practice sessions.
- **Practice sessions:** confirm "To check" rows; fill *Batch*, *Member from*, *Paid until*, *Months attended*.
- When a payment gateway is chosen, payments can update these columns automatically.

## Limits

| | Limit | Meaning here |
|---|---|---|
| Gmail from a script | about 100 recipients a day | about 12 new students a day on the 8-email course (the script stops at 90 and carries on next morning) |
| Brevo free | 300 emails a day | about 33 new students a day |
| Google Sheet | 10 million cells | far more than needed |
| Attendance | a lesson counts as "opened" when the lesson page loads from the email link | it does not show how much of the video was watched |
