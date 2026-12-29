// SPDX-License-Identifier: GPL-3.0-only
import { type FoldersReply, GET_FOLDERS } from '../../../../src/lib/companion-protocol';
import { ENTROPIA_STORE_ID } from '../../../../src/lib/companion-protocol';
import { parseBackup } from '../../../../src/lib/backup';
import type { EntropiaData } from '../../../../src/lib/model';

export const ENTROPIA_ID_KEY = 'entropiaId';

/** Asks the installed Entropía (the one that said hello, else the store one) for its folders. */
export async function loadFolders(
  send: (id: string, msg: unknown) => Promise<unknown>,
  knownId: string | undefined,
): Promise<EntropiaData | null> {
  const ids = [...new Set([knownId, ENTROPIA_STORE_ID].filter((x): x is string => !!x))];
  for (const id of ids) {
    try {
      const reply = (await send(id, { type: GET_FOLDERS })) as FoldersReply | undefined;
      if (reply?.ok) return parseBackup(reply.backup);
    } catch {
      /* not installed or not answering: try the next id */
    }
  }
  return null;
}
