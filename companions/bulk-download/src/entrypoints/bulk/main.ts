// SPDX-License-Identifier: GPL-3.0-only
import { browser } from '#imports';

document.getElementById('title')!.textContent = browser.i18n.getMessage('extName');
document.getElementById('body')!.textContent = browser.i18n.getMessage('aboutBody');
