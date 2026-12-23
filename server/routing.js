import {extname} from 'node:path';

// Source and build directories only serve files, even for extensionless URLs.
// Decimal IDs such as /spaces/2.5 must still reach the router's 404 screen.
export function isAssetRequest(path) {
  if (path.startsWith('/src/') || path.startsWith('/assets/')) return true;
  return extname(path) !== '' && !/\/\d+\.\d+$/.test(path);
}
