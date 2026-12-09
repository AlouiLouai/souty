/**
 * Whole sentences recorded as one clip: the two that a Deaf person signs in
 * Souty.mp4 (S1 and S3). Said in one breath, a sentence sounds like a person
 * talking; the same words played clip after clip sound like a list.
 *
 * A sentence's clip plays only when the signed sentence is exactly these
 * words, in this order; any other sentence is not spoken (lib/voice.ts). Recorded
 * with `pnpm --filter @souty/pwa voice generate S1 S3` (scripts/voice.ts),
 * pronounced as `scripts/voiceText.ts` writes them.
 */
export const VOICE_SENTENCES: Readonly<Record<string, readonly string[]>> = {
  // عسلامة، أنا حجّام، عندي بطاقة إعاقة، فمّا مساعدة مالية؟
  S1: ["3aslema", "ena", "7ajjem", "3andi", "bita9a_i3a9a", "famma", "mousa3da_malia"],
  // وقتاش نرجعلك؟
  S3: ["wa9tech", "narja3lek"],
};
