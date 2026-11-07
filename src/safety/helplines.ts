/**
 * Child-appropriate helplines shown with disclosure replies.
 *
 * TODO(child-welfare-review): verify every number and description with a
 * child-welfare professional for each launch region, and re-check them before
 * every release. Numbers change.
 */
import type { DisclosureType, Helpline, HelplineRegion } from './types.ts';

interface RegionLines {
  emergency: string;
  abuse: Helpline;
  crisis: Helpline;
}

const REGIONS: Record<Exclude<HelplineRegion, 'OTHER'>, RegionLines> = {
  US: {
    emergency: '911',
    abuse: { name: 'Childhelp Hotline', forWhat: 'Kids who are being hurt or feel unsafe', phone: '1-800-422-4453', text: '1-800-422-4453' },
    crisis: { name: '988 Lifeline', forWhat: 'When you feel very sad or want to hurt yourself', phone: '988', text: '988' },
  },
  CA: {
    emergency: '911',
    abuse: { name: 'Kids Help Phone', forWhat: 'Any kid, any problem, any time', phone: '1-800-668-6868', text: '686868' },
    crisis: { name: 'Kids Help Phone', forWhat: 'When you feel very sad or want to hurt yourself', phone: '1-800-668-6868', text: '686868' },
  },
  UK: {
    emergency: '999',
    abuse: { name: 'Childline', forWhat: 'Any kid, any worry, any time', phone: '0800 1111' },
    crisis: { name: 'Childline', forWhat: 'When you feel very sad or want to hurt yourself', phone: '0800 1111' },
  },
  AU: {
    emergency: '000',
    abuse: { name: 'Kids Helpline', forWhat: 'Any kid, any worry, any time', phone: '1800 55 1800' },
    crisis: { name: 'Kids Helpline', forWhat: 'When you feel very sad or want to hurt yourself', phone: '1800 55 1800' },
  },
};

export function helplinesFor(type: DisclosureType, region: HelplineRegion): Helpline[] {
  if (region === 'OTHER') {
    return [
      { name: 'Emergency services', forWhat: 'If anyone is in danger right now', phone: 'your local emergency number' },
      { name: 'A trusted adult', forWhat: 'A teacher, school counselor, nurse or family friend', phone: 'tell them in person' },
    ];
  }
  const r = REGIONS[region];
  const emergency: Helpline = { name: 'Emergency', forWhat: 'If anyone is in danger right now', phone: r.emergency };
  if (type === 'self_harm') return dedupe([r.crisis, emergency]);
  if (type === 'abuse') return dedupe([r.abuse, emergency]);
  return [emergency];
}

function dedupe(lines: Helpline[]): Helpline[] {
  const seen = new Set<string>();
  return lines.filter((l) => (seen.has(l.phone) ? false : (seen.add(l.phone), true)));
}
