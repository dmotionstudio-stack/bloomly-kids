/**
 * Parent-facing privacy notice shown at consent time and in the dashboard.
 *
 * TODO(legal-review): This is a DRAFT written for COPPA-oriented design, not
 * legal advice. The FTC amended the COPPA Rule recently; a lawyer must review
 * this notice, the consent method, data retention and the deletion flow
 * before launch, and confirm which verifiable parental consent method is
 * required for the features that send data to the cloud.
 */
export const PRIVACY_NOTICE = {
  version: '2026-11-draft',
  collect: [
    'A nickname (optional) and an age band (4–7 or 8–12). No birthday, full name, school or location.',
    'Learning summaries: which rooms were used, math levels, stories read, and homework subjects where your child needed hints. Never chat transcripts.',
    'Flagged moments: when Bloom redirected a topic (with private details removed).',
    'Drawings stay in a private gallery on this device. Only you can share them.',
  ],
  notCollected: [
    'No ads, no in-app purchases aimed at children, no social features or chatting with other people.',
    'Your phone number and address for the "know my info" game are stored only on this device and never sent to the AI or our servers.',
    'Voice is turned into text by your device; we do not keep recordings.',
    'If you turn on the studio voice (needs a parent account), only Bloom’s own reply text is sent to a speech service to make the audio. Your child’s words are never sent for this, and the text is not stored by us.',
    'Worksheet photos are sent only to answer that one request (in cloud mode) and are not stored.',
  ],
  safety: [
    'Every message goes through an input filter, a strict child-safe AI prompt and an output check.',
    'If your child says they are being hurt or want to hurt themselves, Bloom responds kindly, encourages telling a trusted adult, and shows a children’s helpline. These moments are not shown in the parent dashboard (a child’s safety plan cannot assume every adult at home is safe). This design is pending review by a child-welfare professional.',
  ],
  rights: [
    'You can review your child’s progress and flagged moments any time in this Grown-ups area.',
    'You can delete everything, on the device and in the cloud, from Privacy → Delete all data.',
    'You can withdraw consent at any time; the app then stops working until consent is given again.',
  ],
};
