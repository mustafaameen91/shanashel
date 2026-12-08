"use client";
// PWA plumbing (service worker, install prompt) + the top-bar "install app" button.
// The listeners attach at module load so `beforeinstallprompt`, which fires once and
// often before hydration, is never missed.
import { useSyncExternalStore } from "react";
import { Compass, Download, Share, Smartphone, SquarePlus } from "lucide-react";
import { Dialog } from "../client";
import { btn } from "../ui";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const isBrowser = typeof window !== "undefined";
const standalone = () =>
  isBrowser && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
/** iPhone/iPad: no install prompt API, the user adds it from Safari's Share sheet. */
export const isIos = () => isBrowser && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

let registration: Promise<ServiceWorkerRegistration | null> | null = null;
export function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (registration) return registration;
  if (!isBrowser || !("serviceWorker" in navigator)) return (registration = Promise.resolve(null));
  // In development the worker runs push-only (?dev=1), so Next's dev server and HMR are untouched.
  const url = process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?dev=1";
  registration = navigator.serviceWorker.register(url, { scope: "/" }).catch((err) => {
    console.warn("[pwa] service worker registration failed", err);
    return null;
  });
  return registration;
}

if (isBrowser) {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    emit();
  });
  void registerServiceWorker();
}

type InstallState = "none" | "native" | "ios";
const snapshot = (): InstallState => (standalone() || installed ? "none" : deferred ? "native" : isIos() ? "ios" : "none");
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

async function promptInstall() {
  const e = deferred;
  if (!e) return;
  await e.prompt();
  const { outcome } = await e.userChoice;
  deferred = null;
  if (outcome === "accepted") installed = true;
  emit();
}

const STEPS = [
  { icon: Compass, text: "افتح هذه الصفحة في متصفح Safari." },
  { icon: Share, text: "اضغط زر المشاركة أسفل الشاشة." },
  { icon: SquarePlus, text: "اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة»." },
  { icon: Smartphone, text: "افتح شناشيل من الأيقونة الجديدة على الشاشة الرئيسية." },
];

/** "Install app" in the top bar: native prompt on Android/desktop, Safari steps on iPhone/iPad. */
export function InstallButton() {
  const state = useSyncExternalStore(subscribe, snapshot, () => "none" as InstallState);
  const label = (
    <>
      <Download className="size-4" aria-hidden />
      <span className="hidden md:inline">تثبيت التطبيق</span>
    </>
  );
  return (
    <>
      <link rel="manifest" href="/manifest.webmanifest" />
      <meta name="theme-color" content="#0E6A63" />
      <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      {state === "native" && (
        <button type="button" onClick={promptInstall} className={btn("secondary", "sm")} aria-label="تثبيت التطبيق">
          {label}
        </button>
      )}
      {state === "ios" && (
        <Dialog
          title="ثبّت شناشيل على الآيفون"
          trigger={(open) => (
            <button type="button" onClick={open} className={btn("secondary", "sm")} aria-label="تثبيت التطبيق">
              {label}
            </button>
          )}
        >
          {(close) => (
            <div>
              <p className="text-body text-slate">أضف التطبيق إلى الشاشة الرئيسية ليفتح بملء الشاشة ويستقبل الإشعارات.</p>
              <ol className="mt-4 space-y-3">
                {STEPS.map((s, i) => (
                  <li key={i} className="flex items-center gap-3 text-body text-ink">
                    <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-petrol/10 text-caption font-semibold text-petrol">{i + 1}</span>
                    <s.icon className="size-5 shrink-0 text-slate" aria-hidden />
                    <span>{s.text}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-5 flex justify-end">
                <button type="button" onClick={close} className={btn("primary")}>حسناً</button>
              </div>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}
