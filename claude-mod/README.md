# Undoable for Claude Code

An undo button for Claude Code. Undoable backs up files before a command or edit changes them, asks you before something that can't be undone, and shows a receipt after every turn with what really changed.

```
claude plugin install undoable --marketplace ganeshuppula02/get
```

Then restart Claude Code. It needs [Node.js](https://nodejs.org) 20 or newer and Claude Code 2.1.295 or newer. Type these in the chat:

- `/undoable`: the panel, with Undo, Approve and Block buttons
- `/undoable undo turn`: put back everything the last turn changed
- `/undoable receipts`: what every turn changed
- `/undoable help`: the rest

**What it can't do:** without Node.js the checks can't run, and Claude Code carries on without them. The status line tells you when that's the case. No tool can catch everything, so keep your normal backups.

**Already use Undoable from the terminal?** Keep both. The normal install does the checking and the plugin only adds the panel and chat commands. Nothing is checked twice.

**Privacy:** backups stay on your computer. No account, no tracking. More: https://github.com/ganeshuppula02/get

**Update:** `claude plugin update undoable@undoable`. **Remove:** `claude plugin uninstall undoable@undoable` (your backups are kept in `~/.undoable`).
