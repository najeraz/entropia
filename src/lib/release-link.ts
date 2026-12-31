// SPDX-License-Identifier: GPL-3.0-only
/** Where the version at the foot of the toolbar menu leads: the notes of that release on GitHub. */
const RELEASES = 'https://github.com/najeraz/entropia/releases';

/**
 * Releases are tagged `entropia-v<version>`. A test copy (built with BUILD_ID) may carry a version
 * that has no release yet, so it opens the list instead of a page that might not exist; this never
 * asks the network.
 */
export function releaseUrl(version: string, testBuild: boolean): string {
  return testBuild ? RELEASES : `${RELEASES}/tag/entropia-v${version}`;
}
