import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

/**
 * Festive background song.
 * Browsers block autoplay, so playback starts on the user's first activity
 * (mouse move / click / touch / keypress). Loops at a soft volume.
 */
export default function SweetAudio({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !src) return;
    el.volume = 0.35;
    el.loop = true;

    let started = false;
    const start = () => {
      if (started || !audioRef.current) return;
      started = true;
      audioRef.current.play().catch(() => {
        started = false;
      });
    };

    const events: (keyof DocumentEventMap)[] = ["click", "mousemove", "touchstart", "keydown", "scroll"];
    events.forEach((e) => document.addEventListener(e, start, { passive: true }));
    // try immediately too (works when the browser already allows it)
    start();

    return () => {
      events.forEach((e) => document.removeEventListener(e, start));
      try {
        el.pause();
      } catch {
        /* noop */
      }
    };
  }, [src]);

  if (!src) return null;

  return (
    <>
      <audio ref={audioRef} src={src} preload="auto" muted={muted} />
      <button
        type="button"
        onClick={() => setMuted((m) => !m)}
        aria-label={muted ? "Unmute festive music" : "Mute festive music"}
        className="fixed bottom-4 right-4 z-[70] flex h-10 w-10 items-center justify-center rounded-full bg-[#104e3d] text-white shadow-lg hover:bg-[#0d3f31] cursor-pointer transition-colors"
      >
        {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>
    </>
  );
}
