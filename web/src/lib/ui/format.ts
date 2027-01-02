/** Such as `1:05` or `1:02:09`. */
export const formatDuration = (milliseconds: number) => {
  const seconds = Math.floor(milliseconds / 1000);
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map((part) =>
    String(part).padStart(2, "0"),
  );
  const hours = Math.floor(seconds / 3600);
  return hours > 0 ? `${hours}:${parts.join(":")}` : parts.join(":").replace(/^0(?=\d)/u, "");
};

const time = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "short" });
const complete = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" });

/** Such as `14:05` today, `Tuesday` this week, and the date before that. */
export const formatWhen = (seconds: number) => {
  const then = new Date(seconds * 1000);
  const today = new Date();
  if (then.toDateString() === today.toDateString()) {
    return time.format(then);
  }
  const days = (today.getTime() - then.getTime()) / 86_400_000;
  return days < 6 ? weekday.format(then) : date.format(then);
};

/** Such as `2027-01-02 14.05.33`, for names of files. */
export const formatForFile = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString("sv-SE").replaceAll(":", ".");

export const formatMoment = (seconds: number) => complete.format(seconds * 1000);
