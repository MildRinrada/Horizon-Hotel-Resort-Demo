"use client";

import { useState } from "react";
import { CalendarDays, CheckCircle2, CircleAlert, Users } from "lucide-react";
import type { components } from "@api-client/schema";
import type { Locale } from "@/lib/hotel";
import { addDays, formatDate, formatMoney, formatNumber } from "@/lib/format";
import { fill } from "@/lib/fill";
import { nightsLabel, type AdminT } from "./ui";

type Sim = components["schemas"]["OtaSimulation"];
type Race = { attempts: number; confirmed: number; sold_out: number; overbookings: number; duration_ms: number };

/** "Try it yourself" ([D-ADMIN-CHANNELS], plan 10.4): both run on the server against copies and save nothing. */
export function TryItYourself({ t, locale, roomTypes, today }: { t: AdminT; locale: Locale; roomTypes: { slug: string; name: string }[]; today: string }) {
  const k = t.channels;
  const [channel, setChannel] = useState("agoda");
  const [room, setRoom] = useState(roomTypes.find((r) => r.slug === "ocean-view-suite")?.slug ?? roomTypes[0]?.slug ?? "");
  const [checkIn, setCheckIn] = useState(addDays(today, 6));
  const [checkOut, setCheckOut] = useState(addDays(today, 8));
  const [sim, setSim] = useState<Sim | null>(null);
  const [simErr, setSimErr] = useState(false);
  const [race, setRace] = useState<Race | null>(null);
  const [busy, setBusy] = useState<"sim" | "race" | null>(null);

  async function post<T>(path: string, body: unknown): Promise<T | null> {
    const res = await fetch(`/api/admin/${path}?lang=${locale}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.ok ? ((await res.json()) as T) : null;
  }

  const names = t.channelNames;
  return (
    <div className="space-y-5">
      <section id="try" className="scroll-mt-6 rounded-md border border-line bg-card-cream p-4" aria-labelledby="sim-title">
        <h3 id="sim-title" className="mb-3 flex items-center gap-2 text-xl">
          <CalendarDays className="size-5 text-gold-ink" aria-hidden="true" /> {k.sim}
        </h3>
        <form
          className="grid grid-cols-2 gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy("sim");
            setSimErr(false);
            const r = await post<Sim>("demo/simulate/ota-booking", { channel, room_type: room, check_in: checkIn, check_out: checkOut });
            setBusy(null);
            setSim(r);
            setSimErr(!r);
          }}
        >
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{k.simChannel}</span>
            <select className="adm-input" value={channel} onChange={(e) => setChannel(e.target.value)}>
              {(["booking_com", "agoda", "expedia"] as const).map((c) => <option key={c} value={c}>{names[c]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{k.simRoom}</span>
            <select className="adm-input" value={room} onChange={(e) => setRoom(e.target.value)}>
              {roomTypes.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{k.checkIn}</span>
            <input type="date" className="adm-input" value={checkIn} min={today} max={addDays(today, 365)} onChange={(e) => {
              setCheckIn(e.target.value);
              if (e.target.value >= checkOut) setCheckOut(addDays(e.target.value, 1));
            }} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{k.checkOut}</span>
            <input type="date" className="adm-input" value={checkOut} min={addDays(checkIn, 1)} max={addDays(checkIn, 30)} onChange={(e) => setCheckOut(e.target.value)} required />
          </label>
          <button type="submit" className="btn btn-sm btn-gold col-span-2" disabled={busy === "sim"}>{k.simButton}</button>
        </form>
        <div aria-live="polite">
          {simErr && <p className="mt-3 rounded-sm bg-error-bg px-3 py-2 text-error">{k.simRange}</p>}
          {sim?.result === "confirmed" && sim.total && sim.channel && (
            <div className="mt-3 rounded-sm bg-ok-bg px-3 py-2 text-ok">
              <p className="flex gap-2 font-semibold">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                {fill(k.simOk, { channel: names[sim.channel.key], nights: nightsLabel(sim.nights ?? 0, t), total: formatMoney(sim.total.amount_minor, sim.total.currency, locale) })}
              </p>
              <p className="mt-1 text-sm text-ink">
                {fill(k.simRooms, { before: sim.available_before ?? 0, after: sim.available_after ?? 0, targets: (sim.pushed_to ?? []).join(", ") })}
              </p>
              <p className="mt-1 text-sm text-ink-soft">{t.common.notSaved}</p>
            </div>
          )}
          {sim?.result === "sold_out" && (
            <p className="mt-3 flex gap-2 rounded-sm bg-warn-bg px-3 py-2 text-warn">
              <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {fill(k.simFull, { nights: (sim.sold_out_nights ?? []).map((d) => formatDate(d, locale, "short")).join(", ") })}
            </p>
          )}
          {sim?.result === "out_of_range" && <p className="mt-3 rounded-sm bg-error-bg px-3 py-2 text-error">{k.simRange}</p>}
        </div>
      </section>

      <section id="race" className="scroll-mt-6 rounded-md border border-line bg-card-cream p-4" aria-labelledby="race-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="race-title" className="flex items-center gap-2 text-xl">
            <Users className="size-5 text-gold-ink" aria-hidden="true" /> {k.race}
          </h3>
          <button
            type="button"
            className="btn btn-sm btn-gold"
            disabled={busy === "race"}
            onClick={async () => {
              setBusy("race");
              setRace(await post<Race>("demo/simulate/race", { attempts: 50 }));
              setBusy(null);
            }}
          >
            {k.raceButton}
          </button>
        </div>
        <div aria-live="polite">
          {race && (
            <div className="mt-3 flex gap-3 rounded-sm bg-ok-bg p-3">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-ok" aria-hidden="true" />
              <div>
                <p>{fill(k.raceGuests, { n: race.attempts })}</p>
                <p>{fill(k.raceResult, { confirmed: race.confirmed, soldOut: race.sold_out })}</p>
                <p className="font-semibold">{fill(k.overbookings, { n: race.overbookings })}</p>
                <p className="mt-1 text-sm text-ink-soft">{fill(k.raceTime, { ms: formatNumber(race.duration_ms, locale) })}</p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
