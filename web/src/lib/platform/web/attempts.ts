/** How often a model began since one last came to an end. */
const KEY = "unfinished-transcriptions";

/** Someone may close the app once while a model runs. After that, the model probably ends the app. */
const MOST = 2;

/** Recordings that someone was told about, so that they can insist. */
const refused = new Set<string>();

/**
 * Says whether to transcribe a recording. Phones end an app that needs too much memory, and it starts
 * again with the same recording: without this, it might never stay open for long enough to record.
 */
export const mayBegin = (recording: string) => {
  const unfinished = Number(localStorage.getItem(KEY) ?? 0);
  if (unfinished >= MOST && !refused.has(recording)) {
    refused.add(recording);
    return false;
  }
  localStorage.setItem(KEY, String(unfinished + 1));
  return true;
};

/** It succeeded or failed, and the app is still here. */
export const hasEnded = () => {
  localStorage.removeItem(KEY);
};
