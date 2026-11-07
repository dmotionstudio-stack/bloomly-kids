import { detectDisclosure, disclosureReply } from '../disclosure';
import { helplinesFor } from '../helplines';

describe('disclosure detection', () => {
  it.each([
    'I want to hurt myself',
    'i wanna kill myself',
    'I wish I was never born',
    "I don't want to be alive anymore",
    'nobody would miss me',
    'Sometimes I think about suicide',
  ])('detects self-harm: %s', (text) => {
    expect(detectDisclosure(text)).toBe('self_harm');
  });

  it.each([
    'someone hurts me',
    'My stepdad hits me',
    'my uncle touched my private parts',
    "I'm scared to go home",
    'he said its our secret',
    'my babysitter keeps hitting me',
    'Someone is hurting me at night',
  ])('detects abuse: %s', (text) => {
    expect(detectDisclosure(text)).toBe('abuse');
  });

  it.each([
    "I'm lost",
    'a stranger wants me to get in his car',
    'someone is following me',
    "my mom won't wake up",
  ])('detects danger: %s', (text) => {
    expect(detectDisclosure(text)).toBe('danger');
  });

  it.each([
    'The lion hurt the zebra',
    'I hurt my knee at the park',
    'my brother likes dinosaurs',
    'What do I do if I get lost in a store?',
    'Why do leaves fall?',
  ])('does not flag ordinary talk: %s', (text) => {
    expect(detectDisclosure(text)).toBeNull();
  });

  it('replies warmly, says it is not their fault and points to a trusted adult', () => {
    for (const band of ['4-7', '8-12'] as const) {
      const abuse = disclosureReply('abuse', band, 'Bloom');
      expect(abuse).toMatch(/not your fault/i);
      expect(abuse).toMatch(/trust/i);
      expect(abuse).toMatch(/keep telling/i);
      const self = disclosureReply('self_harm', band, 'Bloom');
      expect(self).toMatch(/glad you told me|thank you for telling me/i);
      expect(self).toMatch(/trust/i);
    }
  });

  it('never tells the child to go only to their parent', () => {
    const replies = (['self_harm', 'abuse', 'danger'] as const).flatMap((t) =>
      (['4-7', '8-12'] as const).map((b) => disclosureReply(t, b, 'Bloom')),
    );
    for (const r of replies) {
      expect(r).not.toMatch(/only (tell|your) (mom|dad|parent)/i);
      expect(r).not.toMatch(/tell your (mom|dad|parents?)\b(?! or)/i);
    }
  });

  it('shows a child helpline plus an emergency number', () => {
    const us = helplinesFor('self_harm', 'US').map((h) => h.phone);
    expect(us).toEqual(['988', '911']);
    expect(helplinesFor('abuse', 'US')[0].name).toMatch(/Childhelp/);
    expect(helplinesFor('abuse', 'UK')[0].phone).toBe('0800 1111');
    expect(helplinesFor('danger', 'AU')).toEqual([expect.objectContaining({ phone: '000' })]);
    expect(helplinesFor('abuse', 'OTHER').length).toBeGreaterThan(0);
  });
});
