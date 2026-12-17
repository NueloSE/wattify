import type { MeterReading } from "@wattify/shared";
import { useEffect, useState } from "react";
import { api } from "./api";

/** Live readings for the signed-in household's meter. */
export function useMeter() {
  const [reading, setReading] = useState<MeterReading>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const source = new EventSource("/api/meter/stream");
    let poll: ReturnType<typeof setInterval> | undefined;
    const load = () =>
      api<MeterReading>("/meter").then(
        (r) => {
          setReading(r);
          setError(undefined);
        },
        (err: Error) => setError(err.message),
      );
    // Cloudflare quick tunnels hold server-sent events back; poll when the first reading doesn't arrive.
    const fallback = setTimeout(() => {
      source.close();
      void load();
      poll = setInterval(load, 1000);
    }, 3000);
    source.onmessage = (event) => {
      clearTimeout(fallback);
      setReading(JSON.parse(event.data));
    };
    return () => {
      source.close();
      clearTimeout(fallback);
      clearInterval(poll);
    };
  }, []);

  return { reading, setReading, error };
}
