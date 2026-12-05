"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type Ref,
} from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { setFilters } from "@/state";
import { useLiveIntent } from "@/hooks/useLiveIntent";
import {
  hasUsableFilters,
  segmentSentence,
  type SearchIntentResponse,
} from "@/lib/searchIntent";
import { useLandingSentence } from "./LandingSentence";
import { holdInView, useMotionPrefs } from "./motion";
import { useMagnetic } from "./useMagnetic";
import { ADD_MORE_NOTE, geocodeText, resolveSubmit } from "./submitSearch";
import { DEMO_INTENT, DEMO_SENTENCE } from "./demo";

export type AskBarHandle = {
  // Types nothing: shows the demo sentence, "reads" it for a second, then
  // lights its phrases and chips one by one.
  playDemo(): Promise<void>;
  // The demo sentence with nothing lit and no chips (the intro's start).
  showDemoPlain(): void;
  readonly textEl: HTMLElement | null;
};

type Props = {
  id: "hero" | "close";
  placeholder: string;
  variant?: "dark" | "coral";
  ref?: Ref<AskBarHandle>;
};

// What the mirror and chips show: the intent read for `text`, with the first
// `lit` phrases lit.
type Shown = { text: string; intent: SearchIntentResponse | null; lit: number };

const ALL = Number.POSITIVE_INFINITY;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function Chip({ label, note, animate }: { label: string; note?: boolean; animate: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    if (animate) gsap.from(ref.current, { y: 10, opacity: 0, duration: 0.5, ease: "power3.out" });
  });
  return (
    <span ref={ref} className={note ? "chip note" : "chip"}>
      {label}
    </span>
  );
}

export default function AskBar({ id, placeholder, variant = "dark", ref }: Props) {
  const sentence = useLandingSentence();
  const { reduce } = useMotionPrefs();
  const router = useRouter();
  const dispatch = useDispatch();

  const [value, setValue] = useState(sentence.text);
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState<Shown>({ text: sentence.text, intent: sentence.intent, lit: ALL });
  const [note, setNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [settled, setSettled] = useState(false);
  const live = useLiveIntent(typed);

  const typedRef = useRef("");
  const shared = useRef(sentence.text);
  const demoRun = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  useMagnetic(goRef);

  useEffect(() => setSettled(true), []);

  const sync = useCallback(() => {
    if (mirrorRef.current && inputRef.current) {
      mirrorRef.current.scrollLeft = inputRef.current.scrollLeft;
    }
  }, []);
  useEffect(sync);

  // A fresh live answer for what the visitor typed: light it up, and share
  // it with the rest of the page when there is something to show.
  const { intent: liveIntent, status: liveStatus } = live;
  const { setSentence } = sentence;
  useEffect(() => {
    const text = typedRef.current;
    if (text.trim().length < 3) return;
    if (liveStatus === "ready" && liveIntent) {
      setShown({ text, intent: liveIntent, lit: ALL });
      if (hasUsableFilters(liveIntent) && liveIntent.phrases.length > 0) {
        shared.current = text;
        // The sections above rebuild for the new sentence and change height.
        if (formRef.current) holdInView(formRef.current);
        setSentence(text, liveIntent);
      }
    } else if (liveStatus === "unavailable") {
      setShown({ text, intent: null, lit: ALL });
    }
  }, [liveIntent, liveStatus, setSentence]);

  // The other bar shared a sentence: show it here too.
  useEffect(() => {
    if (sentence.text === shared.current) return;
    shared.current = sentence.text;
    demoRun.current += 1;
    typedRef.current = "";
    setTyped("");
    setValue(sentence.text);
    setShown({ text: sentence.text, intent: sentence.intent, lit: ALL });
    setNote(false);
  }, [sentence.text, sentence.intent]);

  const showDemoPlain = useCallback(() => {
    demoRun.current += 1;
    typedRef.current = "";
    setTyped("");
    setValue(DEMO_SENTENCE);
    setShown({ text: DEMO_SENTENCE, intent: DEMO_INTENT, lit: 0 });
    setNote(false);
  }, []);

  const playDemo = useCallback(async () => {
    showDemoPlain();
    const run = demoRun.current;
    setBusy(true);
    await wait(1000);
    setBusy(false);
    for (let i = 1; i <= DEMO_INTENT.phrases.length; i++) {
      if (run !== demoRun.current) return;
      setShown((s) => ({ ...s, lit: i }));
      await wait(240);
    }
  }, [showDemoPlain]);

  useImperativeHandle(
    ref,
    () => ({
      playDemo,
      showDemoPlain,
      get textEl() {
        return textRef.current;
      },
    }),
    [playDemo, showDemoPlain]
  );

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    demoRun.current += 1;
    typedRef.current = next;
    setValue(next);
    setTyped(next);
    setNote(false);
    if (next.trim().length < 3) setShown({ text: next, intent: null, lit: ALL });
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = value.trim();
    if (!text) {
      setNote(true);
      return;
    }
    setBusy(true);
    try {
      const known = shown.intent && shown.text.trim() === text ? shown.intent : null;
      const intent = known ?? (await live.parseNow(text));
      const outcome = await resolveSubmit(text, intent, (place) => geocodeText(place));
      if (outcome.kind === "search") {
        dispatch(setFilters(outcome.filters));
        router.push(outcome.href);
      } else {
        setNote(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const readable = shown.intent && shown.text === value;
  const segments = readable
    ? segmentSentence(value, shown.intent!.phrases)
    : [{ text: value, phrase: undefined }];
  const chips = note ? [] : (shown.intent?.phrases.slice(0, shown.lit) ?? []);
  const thinking = busy || (typed !== "" && live.status === "reading");
  const animate = settled && !reduce;

  return (
    <>
      <form
        className={thinking ? "ask thinking" : "ask"}
        id={`ask-${id}`}
        ref={formRef}
        data-variant={variant}
        autoComplete="off"
        onSubmit={onSubmit}
      >
        <div className="ask-field">
          <div className="q-mirror" aria-hidden="true" ref={mirrorRef}>
            <span className="q-text" ref={textRef}>
              {segments.map((s, i) =>
                s.phrase === undefined ? (
                  <Fragment key={i}>{s.text}</Fragment>
                ) : (
                  <span key={i} className={s.phrase < shown.lit ? "hit on" : "hit"}>
                    {s.text}
                  </span>
                )
              )}
            </span>
          </div>
          <input
            ref={inputRef}
            className="q-input"
            name="q"
            aria-label="Describe the home you want"
            placeholder={placeholder}
            value={value}
            maxLength={280}
            onChange={onChange}
            onScroll={sync}
            onKeyUp={sync}
            onClick={sync}
            onSelect={sync}
          />
        </div>
        <span className="ask-status" aria-hidden={!thinking}>
          Reading…
        </span>
        <button ref={goRef} className="ask-go" type="submit" data-magnetic>
          <span>Search</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M3 10h13M11 4.5 16.5 10 11 15.5" />
          </svg>
        </button>
      </form>
      <div className="chips" data-for={`ask-${id}`} aria-live="polite">
        {note && <Chip label={ADD_MORE_NOTE} note animate={animate} />}
        {chips.map((phrase, i) => (
          <Chip key={`${i}-${phrase.label}`} label={phrase.label} animate={animate} />
        ))}
      </div>
    </>
  );
}
