"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { SearchIntentResponse } from "@/lib/searchIntent";
import { DEMO_INTENT, DEMO_SENTENCE } from "./demo";

type Sentence = {
  text: string;
  intent: SearchIntentResponse;
  source: "demo" | "visitor";
};

type LandingSentenceValue = Sentence & {
  setSentence(text: string, intent: SearchIntentResponse): void;
};

const LandingSentenceContext = createContext<LandingSentenceValue | null>(null);

// The sentence that travels through the page: both search bars, the parse
// section and the results all show the same one. It starts as the demo.
export function LandingSentenceProvider({ children }: { children: ReactNode }) {
  const [sentence, setState] = useState<Sentence>({
    text: DEMO_SENTENCE,
    intent: DEMO_INTENT,
    source: "demo",
  });
  const setSentence = useCallback(
    (text: string, intent: SearchIntentResponse) =>
      setState({ text, intent, source: "visitor" }),
    []
  );
  const value = useMemo(() => ({ ...sentence, setSentence }), [sentence, setSentence]);
  return (
    <LandingSentenceContext.Provider value={value}>{children}</LandingSentenceContext.Provider>
  );
}

export function useLandingSentence(): LandingSentenceValue {
  const value = useContext(LandingSentenceContext);
  if (!value) throw new Error("useLandingSentence needs a LandingSentenceProvider");
  return value;
}
