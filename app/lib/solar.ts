const MANHATTAN_LATITUDE = 40.758;
const MANHATTAN_LONGITUDE = -73.9855;
const MANHATTAN_TIME_ZONE = "America/New_York";

type SolarPosition = {
  azimuth: number;
  elevation: number;
  date: Date;
};

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: MANHATTAN_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const zonedParts = (date: Date) =>
  Object.fromEntries(
    partsFormatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  ) as Record<"year" | "month" | "day" | "hour" | "minute", number>;

const dateForManhattanTime = (baseDate: Date, minutesSinceMidnight: number) => {
  const base = zonedParts(baseDate);
  const hour = Math.floor(minutesSinceMidnight / 60);
  const minute = minutesSinceMidnight % 60;
  const desiredUtc = Date.UTC(base.year, base.month - 1, base.day, hour, minute);
  let candidate = new Date(desiredUtc);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const actual = zonedParts(candidate);
    const actualUtc = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
    );
    candidate = new Date(candidate.getTime() + desiredUtc - actualUtc);
  }
  return candidate;
};

const dayOfYear = (year: number, month: number, day: number) =>
  Math.floor(
    (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86_400_000,
  );

export const getSolarPosition = (
  baseDate: Date,
  minutesSinceMidnight: number,
): SolarPosition => {
  const date = dateForManhattanTime(baseDate, minutesSinceMidnight);
  const local = zonedParts(date);
  const localDay = dayOfYear(local.year, local.month, local.day);
  const gamma =
    ((2 * Math.PI) / 365) *
    (localDay - 1 + (local.hour - 12 + local.minute / 60) / 24);
  const equationOfTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const declination =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const zoneOffsetMinutes =
    (Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
    ) -
      date.getTime()) /
    60_000;
  const trueSolarMinutes =
    minutesSinceMidnight +
    equationOfTime +
    4 * MANHATTAN_LONGITUDE +
    -zoneOffsetMinutes;
  const hourAngle = ((trueSolarMinutes / 4 - 180) * Math.PI) / 180;
  const latitude = (MANHATTAN_LATITUDE * Math.PI) / 180;
  const cosineZenith =
    Math.sin(latitude) * Math.sin(declination) +
    Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle);
  const zenith = Math.acos(Math.min(1, Math.max(-1, cosineZenith)));
  const elevation = 90 - (zenith * 180) / Math.PI;
  const azimuthRadians = Math.atan2(
    Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(latitude) -
      Math.tan(declination) * Math.cos(latitude),
  );
  const azimuth = (azimuthRadians * 180) / Math.PI + 180;

  return { azimuth, elevation, date };
};

export const getManhattanMinutesNow = () => {
  const now = zonedParts(new Date());
  return now.hour * 60 + now.minute;
};

export const formatManhattanTime = (date: Date) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: MANHATTAN_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
