/**
 * What a text-to-speech voice is told to say for each recordable label:
 * the word with its short vowels, in Tunisian pronunciation where that
 * differs from standard Arabic. Used by `voice generate` (scripts/voice.ts).
 *
 * Only the pronunciation lives here. The app still shows and speaks the
 * plain word from the vocabulary; `voiceText.test.ts` checks that each entry,
 * once its vowel marks are removed, is exactly that word.
 *
 * These are a first draft. A Tunisian speaker should listen to the result
 * and correct any word in this file, then run `voice generate <label>` again.
 */
export const VOICED: Readonly<Record<string, string>> = {
  // In the TunSL photos and in Souty.mp4: the greeting and the days
  "3aslema": "عَسْلَامَة",
  "5mis": "الخَمِيس",
  sebt: "السَّبْت",
  thnin: "الِاثْنِين",
  thleth: "الثُّلَاثَاء",
  erb3a: "الإِرْبِعَاء",
  jom3a: "الجُمْعَة",
  a7ad: "الأَحَد",
  // Papers: the signs of Souty.mp4
  "7ajjem": "حَجَّام",
  bita9a_i3a9a: "بِطَاقَةْ إِعَاقَة",
  mousa3da_malia: "مُسَاعْدَة مَالِيَّة",
  na3am: "نَعَمْ",
  matleb_kitebi: "مَطْلَب كِتَابِي",
  bita9a_ta3rif: "بِطَاقَةْ التَّعْرِيف",
  chahada_takwin: "شْهَادَةْ تَكْوِين",
  "3a9d_kra": "عَقْد كِرَاء",
  wa9tech: "وَقْتَاشْ",
  osbou3: "أُسْبُوع",
  ba3d: "بَعْد",
  ena: "أَنَا",
  "3andi": "عَنْدِي",
  famma: "فَمَّا",
  jib: "جِيبْ",
  noskha: "نُسْخَة",
  narja3lek: "نَرْجَعْلِكْ",
  "7adher_milaf_arja3li": "حَضِّرْ المَلَفّ وَارْجَعْلِي",
  // Whole sentences (lib/voiceSentences.ts): the commas and question mark give the voice its pauses and tune
  S1: "عَسْلَامَة، أَنَا حَجَّام، عَنْدِي بِطَاقَةْ إِعَاقَة، فَمَّا مُسَاعْدَة مَالِيَّة؟",
  S3: "وَقْتَاشْ نَرْجَعْلِكْ؟",
  // Signed letters: the app shows the letter, a recording says its name
  "7arf_alif": "أَلِف",
  "7arf_ba": "بَاء",
  "7arf_ta": "تَاء",
  "7arf_tha": "ثَاء",
  "7arf_jim": "جِيم",
  "7arf_7a": "حَاء",
  "7arf_5a": "خَاء",
  "7arf_dal": "دَال",
  "7arf_dhal": "ذَال",
  "7arf_ra": "رَاء",
  "7arf_zay": "زَاي",
  "7arf_sin": "سِين",
  "7arf_chin": "شِين",
  "7arf_sad": "صَاد",
  "7arf_dhad": "ضَاد",
  "7arf_6a": "طَاء",
  "7arf_3ayn": "عَيْن",
  "7arf_ghayn": "غَيْن",
  "7arf_fa": "فَاء",
  "7arf_9af": "قَاف",
  "7arf_kaf": "كَاف",
  "7arf_lam": "لَام",
  "7arf_mim": "مِيم",
  "7arf_noun": "نُون",
  "7arf_ha": "هَاء",
  "7arf_waw": "وَاو",
  "7arf_ya": "يَاء",
};
