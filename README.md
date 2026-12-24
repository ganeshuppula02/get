# Undoable

**An undo button and guardrails for AI coding agents.**
Works with Claude Code, Cursor, Codex CLI and Gemini CLI.

AI agents are fast, and sometimes they delete the wrong folder, drop a table, force-push over your work or read your `.env`. Undoable sits between the agent and your computer and checks every action before it runs:

| What the agent does | What Undoable does |
|---|---|
| Reads, lists, builds, runs tests | 🟢 Lets it through. No prompts for normal work |
| Deletes or overwrites files, changes a connected database | 🟡 Backs it up first, so you can undo it: `undoable undo` |
| Something that can't be backed up: dropping a cloud database, deleting a bucket, a force-push, a live payment, an email | 🔴 Stops and asks a person, and tells the agent what to do instead |

<p align="center"><img src="images/instead.png" width="720" alt="Undoable stopping an agent from deleting a Kubernetes namespace, and telling it what to do instead"></p>

## Install

**Only use Claude Code?** Install the plugin, in any terminal, then restart Claude Code:

```bash
claude plugin install undoable --marketplace ganeshuppula02/get
```

That's all. Type `/undoable help` in the chat to see what it can do. It needs Node.js 20 or newer, Git, and Claude Code 2.1.295 or newer.

**Use Cursor, Codex or Gemini too, or want the `undoable` command in your terminal?** Use the full install. You can have both: nothing is checked twice.

**Windows** (PowerShell):

```powershell
irm https://raw.githubusercontent.com/ganeshuppula02/get/main/install.ps1 | iex
```

**Mac and Linux:**

```bash
curl -fsSL https://raw.githubusercontent.com/ganeshuppula02/get/main/install.sh | sh
```

You need Node.js 20 or newer (the Windows installer offers to install it) and Git.

Then one command protects every AI agent on your computer (Claude Code, Cursor, Codex CLI, Gemini CLI) in every folder, and proves it:

```bash
undoable start
```

It finds the agents you have, sets them up, runs the self-test (for example `Claude Code: 29/29 ✅`), and tells you about any live keys an agent could reach. Restart your agents afterwards. For database protection and a few more options, run `undoable setup` inside a project.

See it work in one minute, on a sample project (no agent needed):

```bash
undoable demo
```

## Prove it's on

Guard scripts can stop working without anyone noticing. This sends 29 fake dangerous actions to your agent's hook, exactly the way Claude Code (and Codex or Gemini, if you set them up) would, and shows what got stopped:

```bash
undoable selftest
```

Nothing runs. It uses a throwaway folder with fake keys, and ends with a score like `29/29 protected ✅`, or tells you what slipped through and how to fix it.

**Would it have stopped real incidents?** Replay PocketOS, Replit, Nx and six more, step by step, against your own setup:

```bash
undoable selftest --incidents
```

Today: stopped 7 of 9, and the other 2 can be undone with one command. Where Undoable can't help, it says so and why.

## Try to break it

`undoable check` tells you how any command would be treated. It never runs the command:

```bash
undoable check "rm -rf build"                      # 🟡 backed up first
undoable check "DELETE FROM orders WHERE id = 3"   # 🟡 the rows are backed up first
undoable check "terraform destroy"                 # 🔴 waits for a person
undoable check "aws s3 ls"                         # 🟢 only reads
```

Deletes hidden in code count too. If the agent writes a script that calls a cloud API to delete something (`fetch(url, {method: "DELETE"})`, `requests.delete(…)`, a Railway `volumeDelete`, `supabase.from(…).delete()`, `prisma.x.deleteMany()` …), then `node cleanup.js`, `python fix.py` or `npm run cleanup` waits for you before it runs.

<p align="center"><img src="images/cloud.png" width="640" alt="undoable check on cloud commands: three stopped, one read let through"></p>

## What it covers

- **What already happened:** `undoable scan` reads Claude Code's own session files on your computer and shows the deletes, wipes and leaked secrets of the last 30 days that nothing could have undone. Nothing is sent anywhere.
- **A receipt after every agent turn** (Claude Code): every file that really changed, by edits, commands, scripts or helper agents, with one undo for the whole turn (`undoable undo t12`) or one file. It never overwrites work you did afterwards.
- **Several agents at once**: asks you before one agent throws away another's uncommitted work (`git stash`, `git checkout .`, a branch switch), and brings deleted worktrees back (`undoable worktrees`).
- **Undo that is checked:** after every undo, each file is compared with how it was, byte for byte: `✅ Checked: 214 files are back exactly as before`, or it names what didn't come back.
- **Stops when it can't check:** if Undoable crashes or can't start, Claude Code stops the action instead of letting it through (Claude Code 2.1.295 or newer).
- **Files:** backs up before deletes and overwrites, including `rm -rf`, `Remove-Item`, `rd /s` and file edits. Undo one action, the last few minutes, or everything one agent did.
- **Git:** backs up before `reset --hard`, `clean`, branch deletes and force-pushes, with a copy outside `.git` so even `rm -rf .git` can be undone.
- **Databases:** asks before `DROP` and `TRUNCATE`; can give the agent its own login that can't drop tables (`undoable db-role`); instant rewind on Neon.
- **Cloud:** stops deleting buckets, databases, servers, namespaces and encryption keys, and the quiet steps before them, like turning off deletion protection. Tested against 125 cloud commands.
- **Windows:** PowerShell and cmd deletes get the same care as `rm`, including the registry.
- **Secrets:** asks before the agent reads `.env` or keys, and before a commit, push or publish would share a key.
- **Real sizes in every question:** "If you say yes, it removes 214 files (37 MB)", "…moves the branch back 2 commits", "…destroys 23 resources". Measured without running anything, so people know what they're approving.
- **Agent tiers:** different rules for different agents: trust Claude Code to deploy to staging, make Codex, helper agents or a junior's session ask first (`tier restricted codex helper` + `ask command: deploy* for restricted`).
- **The STOP button:** one tap on your phone (Telegram or Slack), or `undoable stop`, and every AI agent on your computer stops: its next action is refused and agents started with `undoable run` are interrupted, until you press Resume.
- **Rules you've earned:** `undoable suggest` reads what you approved again and again (never refused) and suggests letting it through. Cloud destroys, database wipes, money and secrets are never suggested.
- **Secret files out of reach:** `undoable run claude --hide-secrets` moves `.env.production`, private keys and credential files out of the project while the agent runs, and puts them back when it exits, or by themselves after a crash. `.env`, `.env.local` and test settings stay so your dev server and tests keep working (`--hide-all` hides those too).
- **Teams:** `undoable team init` shares the setup through git, `team join` checks each teammate is protected, a pull-request check fails any change that weakens the guardrails (a removed rule, a swapped approver, bypass mode), and `team report` merges everyone's week into one page.
- **Send the record where your team looks:** `undoable export --otlp <url>` sends every allow, hold, block, approval, undo and key-proxy call to OpenTelemetry (Datadog, Grafana, Splunk, Elastic …); `--webhook` and JSON lines work too. Each event carries its seal, so an edited record shows up as edited.
- **A report to share:** `undoable report --html` makes one page for the week: what agents did, what was stopped or undone, a selftest score and live keys found. No secrets in it, nothing sent anywhere.
- **The agent never holds your real keys:** `undoable run claude --proxy` gives it a stand-in for Stripe, GitHub, Railway, Vercel, Supabase and other keys. Calls go through Undoable, which adds the real key only to calls it allows: reads go through, deletes, refunds, payouts and emails wait for you. `undoable proxy` shows every call each key made, by which agent and command: the blast radius, visible. When the agent exits you get a per-key summary of what it changed and what was held (also on Telegram/Slack), and the weekly report lists every write.
- **Undo for API calls:** before the key proxy lets a change through that it knows how to reverse, it saves the item as it was. `undoable undo a4` puts it back and checks that it came back: DNS records (Cloudflare, DigitalOcean), environment variables (Vercel, Heroku), GitHub settings, branches and files, Stripe customer and product details. Your key is never saved, and when a call can't be undone (payments, emails, deleted repositories), the question says so.
- **Agents without your live keys:** `undoable run claude` (or codex, gemini) starts the agent with live payment, cloud, database and GitHub keys taken out of its reach. `--allow NAME` keeps one on purpose.
- **Keys you forgot about:** the moment you set it up, it tells you about live keys an agent could reach, including ones written into ordinary project files (`scripts/cleanup.sh:2  RAILWAY_TOKEN`). Names only, never values.
- **Wrong environment:** when the branch or task is staging/dev but the command uses a production key from `.env.production`, `--env production`, or a prod host, profile or cluster, a person decides. This is how an agent on a staging task wiped a production database in 2026.
- **Hijacked agents:** stops uploading secret files (`curl -d @.env …`), git settings and hooks that run programs by themselves, and VS Code tasks that run when a folder opens.
- **MCP tools:** GitHub, Slack, email, database and cloud servers get the same checks: reads go through; deletes, merges, deploys, sends and anything carrying a secret wait for you.
- **Money and messages:** live payments, emails and posts wait for a person (test mode goes through).
- **Packages:** asks before installing a package that doesn't exist, or looks like a misspelling of a popular one.
- **Runaway agents:** notices an agent stuck in a loop or starting helper after helper, and asks before it burns more tokens.
- **Your rules:** `.undoable/rules` lets you block folders, require a teammate's OK, or allow things you trust.

<p align="center"><img src="images/windows.png" width="720" alt="undoable check on PowerShell deletes"></p>

## Approve from anywhere

When an agent can't ask in the terminal, approve or block from `undoable dashboard`, Slack or Telegram.

## In the Claude Code chat

With the plugin, everything is one message away:

| Type | What happens |
|---|---|
| `/undoable` | The panel: what was backed up, what asked you, what's waiting, with Undo, Approve and Block buttons |
| `/undoable undo turn` | Puts back everything the last turn changed |
| `/undoable receipts` | What every turn really changed |
| `/undoable worktrees` | Agents' separate copies; bring a deleted one back |
| `/undoable stop` | Stops every agent, until `/undoable resume` |

The status line shows `🛡️ Undoable on`. If Node.js is missing the checks can't run and Claude Code carries on without them, and the status line says that instead. The full install is stricter: there, a check that can't run stops the action.

Update it with `claude plugin update undoable@undoable`.

## Privacy

- Undoable runs on your computer. Backups stay on your computer. There is no account and no tracking.
- It contacts the npm and PyPI registries only to check package names before an install (turn this off with `UNDOABLE_PACKAGE_CHECKS=off`).
- Once a day it reads `version.json` from this repository, to tell you when a newer version is out (turn this off with `UNDOABLE_UPDATE_CHECK=off`). Nothing is sent.
- It contacts Slack, Telegram or Neon only if you set them up.
- When it lists credentials an agent could reach (`undoable creds`), it shows names only, never values.
- **How installs are counted:** the installer downloads Undoable from this repository's GitHub Releases, as `undoable-install.tgz` on a new computer or `undoable-update.tgz` when it's already installed. GitHub counts downloads of each file, and that total is the only number we see. Plugin installs aren't counted by us at all. Undoable itself sends nothing, and no one is identified.

## Remove it

```bash
undoable remove
npm uninstall -g undoable-cli
```

The plugin: `claude plugin uninstall undoable@undoable`. Your backups stay in `~/.undoable`.

Run them in this order. If you uninstall first, Claude Code can't start Undoable's check and refuses every action until you take the hook out.

**What it isn't:** a sandbox. It reads what an agent is about to run and decides, so code that hides what it does well enough can get past it.

## Feedback

Tried it? Two minutes of feedback helps a lot:

```bash
undoable feedback
```

It opens a ready-to-fill page here (a public GitHub issue) with four short questions. Only Undoable's version, your operating system and which agents are set up are filled in, never code, keys or file names, and nothing is sent until you press Submit. You can also open an issue directly.

## About

Undoable is in early testing, built by Ganesh Uppula. This repository hosts the installers and the packaged program; the source code is not public. Free to use for evaluation; see the LICENSE inside the package.

**Found something that slips through, or a prompt that's annoying?** That's the most useful feedback there is. Message Ganesh Uppula on LinkedIn.
