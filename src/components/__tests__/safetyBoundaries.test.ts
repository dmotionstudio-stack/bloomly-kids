/**
 * Static checks for promises the app makes to families:
 * - the practice emergency dialer can never place a real call;
 * - family info (phone, address) never reaches the AI or the cloud;
 * - the child side has no share button for the gallery.
 */
import fs from 'fs';
import path from 'path';

const src = path.join(__dirname, '..', '..');
const read = (rel: string) => fs.readFileSync(path.join(src, rel), 'utf8');

function filesUnder(dir: string): string[] {
  return fs.readdirSync(path.join(src, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : filesUnder(rel);
    return /\.(ts|tsx)$/.test(e.name) ? [rel] : [];
  });
}

describe('safety boundaries', () => {
  it('keeps the practice dialer unable to call anyone', () => {
    const code = read('components/PracticeDialer.tsx').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).not.toMatch(/Linking/);
    expect(code).not.toMatch(/expo-linking/);
    expect(code).not.toMatch(/tel:/);
    expect(code).not.toMatch(/openURL/);
    expect(read('components/PracticeDialer.tsx')).toMatch(/PRACTICE PHONE/);
  });

  it('never lets AI, safety, sync or Supabase code read family info', () => {
    for (const f of [...filesUnder('ai'), ...filesUnder('safety'), 'lib/sync.ts', 'lib/supabase.ts']) {
      expect({ f, imports: /lib\/secure|from '\.\/secure'|getFamilyInfo/.test(read(f)) }).toEqual({ f, imports: false });
    }
  });

  it('keeps the info game away from the AI client and the network', () => {
    const code = read('components/InfoGame.tsx');
    expect(code).not.toMatch(/ai\/client|askGuide|useGuide|supabase|sync|fetch\(/);
  });

  it('has no share action in the kid-side Create Studio', () => {
    expect(read('app/rooms/create.tsx')).not.toMatch(/\bShare\b/);
  });
});
