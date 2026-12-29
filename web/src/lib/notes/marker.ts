/** Where a recording is in the text of a note: a line of Markdown that `app-core` knows as well. */
export const markerOf = (id: string) => `![](recording:${id})`;

/** Finds such a line, and the id in it, at the start of some text. */
export const MARKER = /^!\[\]\(recording:([\w-]+)\)[ \t]*(?:\n+|$)/u;

export const MARKER_START = "![](recording:";

export const isInText = (body: string, id: string) => body.includes(markerOf(id));

/** Adds a recording at the end. */
export const withRecording = (body: string, id: string) =>
  [body.trimEnd(), markerOf(id)].filter((block) => block !== "").join("\n\n");

export const withoutRecording = (body: string, id: string) =>
  body
    .split("\n\n")
    .filter((block) => block !== markerOf(id))
    .join("\n\n");

/** Adds text below a recording, or at the end if the recording is not in the text. */
export const withTextBelow = (body: string, id: string, text: string) =>
  isInText(body, id)
    ? body.replace(markerOf(id), () => `${markerOf(id)}\n\n${text}`)
    : [body.trimEnd(), text].filter((block) => block !== "").join("\n\n");

/** The recordings in the text, from the top. */
export const idsIn = (body: string) =>
  body.split("\n").flatMap((line) => MARKER.exec(line)?.[1] ?? []);
