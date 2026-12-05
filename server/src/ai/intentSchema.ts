import { z } from "zod";
import { Amenity, Highlight, PropertyType } from "@prisma/client";

export const INTENT_FIELDS = [
  "beds",
  "baths",
  "priceMin",
  "priceMax",
  "propertyType",
  "amenities",
  "highlights",
  "petsAllowed",
  "place",
  "nearness",
] as const;

export type IntentField = (typeof INTENT_FIELDS)[number];

// No min/max/regex constraints: structured outputs ignore them.
// Ranges are enforced afterwards by sanitizeIntent.
export const IntentSchema = z.object({
  beds: z.number().nullable().describe("Minimum bedrooms. Studio = 0."),
  baths: z.number().nullable().describe("Minimum bathrooms."),
  priceMin: z.number().nullable().describe("Minimum monthly rent in USD."),
  priceMax: z.number().nullable().describe("Maximum monthly rent in USD."),
  propertyType: z.enum(PropertyType).nullable(),
  amenities: z.array(z.enum(Amenity)),
  highlights: z.array(z.enum(Highlight)),
  petsAllowed: z
    .boolean()
    .nullable()
    .describe("true only when the sentence asks for pets, dogs or cats."),
  place: z
    .string()
    .nullable()
    .describe("The place exactly as the visitor wrote it, e.g. 'downtown'."),
  nearness: z.enum(["walking", "near", "anywhere"]).nullable(),
  phrases: z.array(
    z.object({
      text: z
        .string()
        .describe("An exact substring of the visitor's sentence."),
      field: z.enum(INTENT_FIELDS),
      label: z
        .string()
        .describe("Short human chip text, e.g. 'Up to $2,000/mo'."),
    })
  ),
});

export type RawIntent = z.infer<typeof IntentSchema>;
export type IntentPhrase = RawIntent["phrases"][number];

export type IntentFilters = Pick<
  RawIntent,
  | "beds"
  | "baths"
  | "priceMin"
  | "priceMax"
  | "propertyType"
  | "amenities"
  | "highlights"
  | "petsAllowed"
>;

export type IntentLocation = {
  label: string;
  coordinates: [number, number];
  radiusKm: number;
};

export type SearchIntentResponse = {
  filters: IntentFilters;
  phrases: IntentPhrase[];
  location: IntentLocation | null;
};
