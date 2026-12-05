import { cleanParams } from "@/lib/utils";
import type { FiltersState } from "@/state";

const parseRange = (value: string) =>
  value.split(",").map((part) => (part === "" ? null : Number(part)));

const parseNumberList = (value: string) => value.split(",").map(Number);

const parseList = (value: string) => value.split(",").filter(Boolean);

const parseNumber = (value: string) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const PARSERS: Record<string, (value: string) => unknown> = {
  priceRange: parseRange,
  squareFeet: parseRange,
  coordinates: parseNumberList,
  amenities: parseList,
  highlights: parseList,
  petsAllowed: (value) => value === "true",
  radiusKm: parseNumber,
};

export const searchParamsToFilters = (
  params: URLSearchParams
): Partial<FiltersState> => {
  const parsed: Record<string, unknown> = {};
  params.forEach((value, key) => {
    parsed[key] = PARSERS[key] ? PARSERS[key](value) : value;
  });
  return cleanParams(parsed) as Partial<FiltersState>;
};
