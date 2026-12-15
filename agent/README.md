# Marketplace sync: the local agent

Claude Code + the Claude in Chrome extension, on the office's computer, read the ads in a visible, signed-in Chrome. `market-agent.mjs`
checks what was read and sends it to the CRM (admin "מרקטפלייס"). It needs Node 20+ and no packages.

**Read only.** A sync never publishes, edits, renews, deletes, switches profile or opens a chat. No Playwright / Puppeteer / Selenium, no
unofficial API. A CAPTCHA, a warning or a sign-in page stops the sync and goes to a person. Facebook passwords are never asked for or stored.

## Connecting a computer (once)

Admin → מרקטפלייס → "חיבור מחשב" gives a code for 10 minutes and one use. On the computer: `node market-agent.mjs pair <code>`. The token
is kept in `~/.afik/market-agent.json` and opens only `market-agent-*`. "ניתוק" in the admin ends it.

## A sync

1. `node market-agent.mjs beat`. `due` empty → stop here.
2. Open a new Chrome tab and go through the checks in order, each from what is really seen: `chrome`, `extension`, `facebook` (signed in),
   `identity` (the name, and the number in the "Marketplace profile" link), `marketplace`, `listings`. A failed check is `false`, one
   that wasn't reached is left out, and the sync is still sent so the CRM shows what is wrong.
3. `/marketplace/you/selling`: scroll until the page height stays the same three times. Save `get_page_text` as it is in `listings.txt`,
   and the result of this in `ids.txt`:
   ```js
   [...document.querySelectorAll('[aria-label^="Boost listing for"]')].map(a => (/target_id=(\d+)/.exec(a.href || '') || [])[1]).join(',')
   ```
4. `/marketplace/you/insights`: the four account numbers for the last 7 days.
   Then each open real-estate ad's own statistics, with ordinary clicks in the page: on "Your listings" click the ad's title, then the
   "Insights" tab, and for each of "Past 7 days", "Past 14 days" and "Past 30 days" in its menu wait for the numbers and run this. Every result is
   one line of `stats.txt`. Close the window with its X. Never press anything else in it: the same window has "Mark as sold" and "Delete listing".
   An ad that wouldn't open is left out.
   ```js
   const d = [...document.querySelectorAll('[role=dialog]')].find(x => /Marketplace insights/.test(x.innerText)), t = d.innerText, n = k => { const m = new RegExp('([\\d,.]+)(K?) ' + k).exec(t.slice(t.indexOf('Marketplace insights'))); return m ? Math.round(m[1].replace(/,/g, '') * (m[2] ? 1000 : 1)) : '' };
   [(/target_id=(\d+)/.exec(d.querySelector('a[href*="target_id="]')?.href || '') || [])[1] || '', (t.split('\n').find((x, i, a) => /^₪/.test(a[i + 1] || '')) || '').trim(), (/Past (\d+) days/.exec(t) || [])[1], n('clicks? on listing'), n('listing saves?'), n('listing shares?')].join('\t')
   ```
5. `/marketplace/inbox/`: how many chats per ad title. This returns titles and counts; buyers' names and messages are never read out,
   saved or sent. Save the result in `chats.txt`; `settled: false` means `chatsComplete` is false.
   ```js
   const wait = ms => new Promise(r => setTimeout(r, ms)), rows = () => [...document.querySelectorAll('[role=button]')].filter(b => b.offsetHeight > 50 && b.offsetHeight < 140 && (b.textContent || '').includes('·') && b.querySelector('img,image,svg'))
   const leaves = b => { const w = document.createTreeWalker(b, 4), o = []; while (w.nextNode()) { const t = w.currentNode.textContent.trim(); if (t) o.push(t) } return o }
   let n = 0, still = 0; for (let i = 0; i < 40 && still < 3; i++) { const r = rows(); r.at(-1)?.scrollIntoView({ block: 'end' }); scrollBy(0, 2500); await wait(1500); const m = rows().length; still = m === n ? still + 1 : 0; n = m }
   const c = {}; for (const b of rows()) { const p = leaves(b), k = p.indexOf('·'); if (k > 0 && p[k + 1]) { const t = p[k + 1].slice(0, 60); c[t] = (c[t] || 0) + 1 } }
   JSON.stringify({ settled: still >= 3 }) + '\n' + Object.entries(c).map(([t, x]) => x + '\t' + t).join('\n')
   ```
6. `read.json`: `{ "account": { "id", "name", "type": "profile" | "page" }, "checks": { … }, "complete": true only if step 3 reached the end,
   "chatsComplete", "insights": { "days": 7, "clicks", "saves", "shares", "followers" }, "blocked", "note" }`. A number that wasn't seen is left out, never 0.
7. `node market-agent.mjs check <folder>`, compare the count with the page, then `node market-agent.mjs sync <folder>`. Close the tab and
   delete the folder.

An ad that can't be parsed, or ids that don't match the ads in number, makes the read partial: the CRM says so and marks nothing as gone.

## What Facebook shows (checked 2026-12-15)

Per ad: clicks, saves and shares of the last 7, 14 or 30 days, in the ad's "Insights" tab. A click is a view of the ad's page, so views and clicks
are the same number. The number on the "Your listings" card is the 14-day one, not since the ad was posted. Per account: the same and followers.
Chats can be counted by title; ads with the same title share one count. Not found on the screens checked: impressions, contact-button clicks, other
periods or any history, so the CRM keeps each day's reading itself.
