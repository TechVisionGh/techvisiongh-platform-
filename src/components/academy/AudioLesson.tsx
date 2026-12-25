"use client";

import { useRef, useState } from "react";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

/** The browser's own audio controls, plus speed buttons that work the same in every browser. */
export function AudioLesson({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [rate, setRate] = useState(1);
  return (
    <div className="card p-4">
      <audio ref={ref} controls preload="metadata" src={src} className="w-full" aria-label={`Audio for ${title}`}>
        Your browser cannot play this audio. <a href={src}>Download it</a>.
      </audio>
      <div role="group" aria-label="Playback speed" className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted" aria-hidden="true">Speed</span>
        {SPEEDS.map((s) => (
          <button key={s} type="button" aria-pressed={rate === s} onClick={() => { if (ref.current) ref.current.playbackRate = s; setRate(s); }}
            className={`min-h-11 border px-3 ${rate === s ? "border-ink bg-ink text-paper" : "border-line"}`}>
            {s === 1 ? "Normal" : `${s}×`}<span className="sr-only"> speed</span>
          </button>
        ))}
      </div>
    </div>
  );
}
