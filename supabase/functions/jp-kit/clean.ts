// What an equipment list may hold. Everything else is dropped before saving.
export const KINDS = ["camera", "lens", "light", "strobe", "flash", "drone", "gimbal", "tripod", "mic", "monitor", "filter", "battery", "cards", "drive", "laptop", "bag", "other"];
const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

export function clean(d: unknown) {
  const o = d as Record<string, unknown>;
  if (!o || typeof o !== "object" || !Array.isArray(o.items)) throw new Error("The equipment list could not be read.");
  if (o.items.length > 80) throw new Error("The page can hold up to 80 pieces.");
  const items = o.items.map((x) => {
    const i = (x || {}) as Record<string, unknown>, name = str(i.name, 80);
    if (!name) throw new Error("Every piece needs a name.");
    return {
      name, kind: KINDS.includes(String(i.kind)) ? String(i.kind) : "other", group: str(i.group, 60), tag: str(i.tag, 60), description: str(i.description, 500),
      specs: (Array.isArray(i.specs) ? i.specs : []).map((s) => str(s, 60)).filter(Boolean).slice(0, 8), qty: Math.max(1, Math.min(99, Math.round(Number(i.qty)) || 1)),
    };
  });
  return { title: str(o.title, 80), intro: str(o.intro, 500), note: str(o.note, 200), items };
}

export function newKey() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"; let k = "";
  while (k.length < 22) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < A.length * 4 && k.length < 22) k += A[b % A.length];
  return k;
}
