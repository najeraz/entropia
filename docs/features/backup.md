# Back up and restore folders (JSON)

- **Jira:** KAN-9
- **Version:** 0.6.22
- **Status:** Done

## What it does

Saves all your folders and saved chats to a JSON file and brings them back
from such a file, for example on a new computer. Everything happens in the
browser: the file is created and read locally, nothing is uploaded.

## How to use it

1. Open the panel and its ⋯ menu; both entries are under **Folders**.
2. **Export JSON** downloads `entropia-backup-YYYY-MM-DD.json`. It is hidden only while
   there are no folders and no chats; folders without chats can be exported.
3. **Import JSON** asks for such a file and adds its contents. The result shows as a toast over the bottom of the panel:
   it closes by itself after 4 s (10 s for errors) or on click.

## How it works

- **Key files:** `src/lib/backup.ts` (build, validate and merge, pure
  functions), `src/ui/App.tsx` (`BackupControls` in the panel footer).
- **Data:** reads the whole `EntropiaData`; import writes it through `update`.
  The file is `{ format: "entropia-backup", exportedAt, data, copies? }`; `copies` holds the chat copies used by search inside chats ([chat-search.md](chat-search.md)) when there are any.
- **Flow:** import parses the file, drops invalid entries, merges, saves, and
  the panel refreshes through the storage watcher.
- **Strings:** `backupExport`, `backupImport`, `importDone`, `importInvalid`,
  `importNewer`.

## Rules and edge cases

- Import only adds. On an id clash the existing folder or item wins, and a
  chat already saved (same platform and chat id) is skipped, so importing the
  same file twice changes nothing and nothing is ever lost.
- Folders pointing to a missing or looping parent go to the top level; items
  pointing to a missing folder become uncategorized.
- Entries with a missing field or a non-http(s) URL are dropped.
- A file from a newer schema version is refused.
- No new permission: the file is read with a file picker and written as a
  normal download.

## Tests

`tests/backup.test.ts`. By hand: export, delete a folder, import, and check
the folder is back and the others are untouched.

## Known limitations and next steps

No "replace everything" mode on purpose. No automatic backups.
