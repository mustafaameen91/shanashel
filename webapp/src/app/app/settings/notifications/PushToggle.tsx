"use client";
// Per-device web-push switch (Lintel PushToggle + lib/pwa push helpers).
import { useEffect, useState } from "react";
import { BellOff, BellRing, LoaderCircle } from "lucide-react";
import { btn, cx } from "@/components/ui";
import { isIos, registerServiceWorker } from "@/components/shell/InstallButton";

type PushState = "unsupported" | "needs-install" | "server-disabled" | "denied" | "off" | "on";

const MESSAGE: Record<PushState, string> = {
  on: "الإشعارات مفعّلة على هذا الجهاز.",
  off: "الإشعارات متوقفة على هذا الجهاز.",
  denied: "المتصفح يمنع الإشعارات لهذا الموقع. اسمح بها من إعدادات المتصفح ثم أعد المحاولة.",
  unsupported: "هذا المتصفح لا يدعم الإشعارات الفورية.",
  "server-disabled": "الإشعارات الفورية غير مفعّلة على الخادم بعد. ستبقى الإشعارات تظهر داخل التطبيق.",
  "needs-install": "على الآيفون، تعمل الإشعارات فقط بعد تثبيت التطبيق على الشاشة الرئيسية.",
};

const standalone = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function b64ToBytes(base64: string) {
  const raw = atob((base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

let vapid: Promise<{ enabled: boolean; key: string | null }> | null = null;
const vapidKey = () => (vapid ??= fetch("/api/push").then((r) => (r.ok ? r.json() : { enabled: false, key: null })).catch(() => ({ enabled: false, key: null })));

async function getState(): Promise<PushState> {
  if (!supported()) return isIos() && !standalone() ? "needs-install" : "unsupported";
  if (!(await vapidKey()).enabled) return "server-disabled";
  if (Notification.permission === "denied") return "denied";
  const sub = await (await registerServiceWorker())?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

async function enable(): Promise<PushState> {
  const v = await vapidKey();
  if (!v.enabled || !v.key) return "server-disabled";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "off";
  if (!(await registerServiceWorker())) return "unsupported";
  const ready = await navigator.serviceWorker.ready;
  const sub = (await ready.pushManager.getSubscription()) ?? (await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(v.key) }));
  const res = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
  if (!res.ok) throw new Error("subscribe_failed");
  return "on";
}

async function disable(): Promise<PushState> {
  const sub = await (await registerServiceWorker())?.pushManager.getSubscription();
  if (sub) {
    await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe();
  }
  return "off";
}

export function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    getState().then(setState);
  }, []);

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      setState(state === "on" ? await disable() : await enable());
    } catch {
      setError("تعذّر تغيير إعداد الإشعارات. أعد المحاولة.");
      setState(await getState());
    } finally {
      setBusy(false);
    }
  }

  const on = state === "on";
  const usable = state === "on" || state === "off";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <span className={cx("grid size-11 shrink-0 place-items-center rounded-full", on ? "bg-gain/10 text-gain" : "bg-slate/10 text-slate")} aria-hidden>
          {on ? <BellRing className="size-5" /> : <BellOff className="size-5" />}
        </span>
        <p role="status" className={cx("min-w-0 flex-1 text-body", state === "denied" ? "text-flag" : "text-ink")}>
          {state ? MESSAGE[state] : "جارٍ فحص حالة الإشعارات على هذا الجهاز…"}
        </p>
        {usable && (
          <button type="button" onClick={toggle} disabled={busy} className={btn(on ? "secondary" : "primary")}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {on ? "إيقاف الإشعارات" : "تفعيل الإشعارات"}
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-caption text-flag">{error}</p>}
    </div>
  );
}
