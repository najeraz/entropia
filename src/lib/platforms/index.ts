// SPDX-License-Identifier: GPL-3.0-only
/** Todas las plataformas, por id: para mostrar de dónde es un chat guardado. */
import type { PlatformId } from '../model';
import { chatgpt } from './chatgpt';
import { claude } from './claude';
import type { PlatformAdapter } from './types';

export const platforms: Record<PlatformId, PlatformAdapter> = { claude, chatgpt };
