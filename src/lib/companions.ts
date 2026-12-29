// SPDX-License-Identifier: GPL-3.0-only
/** Entropía's side of the companion messages (see companion-protocol.ts). */
import { toBackupJson } from './backup';
import { COMPANION_IDS, type FoldersReply, GET_FOLDERS } from './companion-protocol';
import type { EntropiaData } from './model';

/** Folders and chat identifiers only: notes, links and saved copies stay out. */
export function foldersReply(data: EntropiaData): FoldersReply {
  const items = Object.fromEntries(Object.entries(data.items).filter(([, i]) => i.kind === 'chat'));
  return { ok: true, backup: toBackupJson({ ...data, items }) };
}

/** Answers a message from another extension; undefined when it is not for us. */
export function answerExternal(
  senderId: string | undefined,
  msg: unknown,
  data: () => Promise<EntropiaData>,
): Promise<FoldersReply> | undefined {
  if (!senderId || !COMPANION_IDS.includes(senderId)) return undefined;
  if ((msg as { type?: unknown } | null)?.type !== GET_FOLDERS) return undefined;
  return data().then(foldersReply, () => ({ ok: false as const }));
}
