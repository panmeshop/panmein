import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const FlowerRain = lazy(() => import("./FlowerRain"));
const SweetAudio = lazy(() => import("./SweetAudio"));

type Sweet = {
  flowers: boolean;
  song: boolean;
  songUrl: string;
};

const EMPTY: Sweet = { flowers: false, song: false, songUrl: "" };

/**
 * Festive (Independence Day) layer for the whole site.
 * Fully admin controlled and realtime — no refresh needed.
 */
export default function SweetLayer() {
  const [mounted, setMounted] = useState(false);
  const [s, setS] = useState<Sweet>(EMPTY);

  useEffect(() => {
    setMounted(true);
    let alive = true;

    const load = async () => {
      const { data, error } = await supabase.rpc("get_sweet_settings" as any);
      if (!alive || error) return;
      const row: any = Array.isArray(data) ? data[0] : data;
      if (!row) return;
      setS({
        flowers: !!row.flowers_enabled,
        song: !!row.song_enabled,
        songUrl: String(row.song_url ?? ""),
      });
    };

    load();

    const channel = supabase
      .channel("app_settings_sweet")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, (payload: any) => {
        const key = (payload?.new?.key ?? payload?.old?.key ?? "") as string;
        if (key.startsWith("sweet_")) load();
      })
      .subscribe();

    const poll = setInterval(load, 20000);

    return () => {
      alive = false;
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, []);

  if (!mounted) return null;

  return (
    <Suspense fallback={null}>
      {s.flowers && <FlowerRain />}
      {s.song && s.songUrl && <SweetAudio src={s.songUrl} />}
    </Suspense>
  );
}
