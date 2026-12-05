// Express's "trust proxy" takes a boolean, a hop count or a list of subnets.
// Number("true") is NaN, which Express treats as trusting nothing, so the
// value is parsed by shape instead.
export const parseTrustProxy = (
  value: string | undefined
): boolean | number | string | undefined => {
  const v = value?.trim();
  if (!v) return undefined;
  if (/^true$/i.test(v)) return true;
  if (/^false$/i.test(v)) return false;
  if (/^\d+$/.test(v)) return Number(v);
  return v;
};
