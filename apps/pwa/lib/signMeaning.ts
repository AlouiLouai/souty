/**
 * A picture of what a word means, for the sign guide's tiles whose sign has
 * no hand drawing yet (`shapeForSign` in `@souty/vocabulary`). It stands in
 * for the drawing, so the tile still says something instead of showing an
 * empty frame; it is a hint about the word, not about how the sign is made.
 *
 * A sign without an entry falls back to its category's icon.
 */
import {
  Accessibility,
  Award,
  CalendarRange,
  Check,
  Clock,
  Copy,
  FilePenLine,
  FolderOpen,
  Hand,
  HandCoins,
  HandGrab,
  IdCard,
  KeyRound,
  PackageOpen,
  Scissors,
  Search,
  StepForward,
  Undo2,
  User,
  type LucideIcon,
} from "lucide-react";

/** The words of the sentences of Souty.mp4: signs of two hands or with a movement, which one still hand cannot show. */
export const MEANING_ICONS: Readonly<Record<string, LucideIcon>> = {
  "3aslema": Hand,
  "7ajjem": Scissors,
  bita9a_i3a9a: Accessibility,
  mousa3da_malia: HandCoins,
  na3am: Check,
  matleb_kitebi: FilePenLine,
  bita9a_ta3rif: IdCard,
  chahada_takwin: Award,
  "3a9d_kra": KeyRound,
  wa9tech: Clock,
  osbou3: CalendarRange,
  ba3d: StepForward,
  ena: User,
  "3andi": HandGrab,
  famma: Search,
  jib: PackageOpen,
  noskha: Copy,
  narja3lek: Undo2,
  "7adher_milaf_arja3li": FolderOpen,
};
