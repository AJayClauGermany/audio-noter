import { createContext } from "svelte";

/** Tells the cards in an editor which note they are in. */
export const [getNoteId, setNoteId] = createContext<string>();
