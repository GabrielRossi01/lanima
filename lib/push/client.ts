import { isIOSDevice, isStandalone } from "@/lib/pwa/platform";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Turning notifications on for this device (Perfil › Notificações). Optional by design (section 2):
 * nothing in the app waits for them. On iPhone and iPad they need the installed app (iOS 16.4+).
 */

export type PushSupport =
  /** This browser can receive them. */
  | "ok"
  /** iPhone or iPad in the browser: only the app on the home screen receives them. */
  | "ios-install"
  | "unsupported";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const ios = isIOSDevice({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints });
  const standalone = isStandalone({
    displayModeStandalone: window.matchMedia("(display-mode: standalone)").matches,
    navigatorStandalone: (navigator as { standalone?: boolean }).standalone,
  });
  const capable = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (ios && (!standalone || !capable)) return "ios-install";
  return capable ? "ok" : "unsupported";
}

/**
 * The worker's registration, once it is active: subscribing needs an active worker, and on a first
 * visit it may still be saving the app for offline use. None in `next dev`, where the app registers
 * no worker: then it gives up.
 */
async function registration(waitMs = 30_000): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((done) => setTimeout(() => done(null), waitMs)),
  ]);
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** The VAPID public key as the bytes PushManager wants (it comes as base64url). */
export function vapidKeyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = `${base64url}${"=".repeat((4 - (base64url.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Saves this device for whoever is signed in (a shared tablet's browser passes to her). */
export async function saveSubscription(subscription: PushSubscription): Promise<void> {
  const json = subscription.toJSON();
  const { error } = await getSupabase().rpc("save_push_subscription", {
    p_endpoint: subscription.endpoint,
    p_p256dh: json.keys?.p256dh ?? "",
    p_auth: json.keys?.auth ?? "",
  });
  if (error) throw error;
}

export type EnableOutcome = "ativado" | "negado" | "indisponivel";

/** Asks for permission (the browser's own question) and subscribes this device. */
export async function enablePush(): Promise<EnableOutcome> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const reg = await registration();
  if (!publicKey || !reg) return "indisponivel";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "negado";
  const subscription =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKeyBytes(publicKey) }));
  await saveSubscription(subscription);
  return "ativado";
}

/**
 * Stops this device's notifications (signing out on a shared tablet). Best effort and quick: the
 * server forgets the subscription the next time the push service answers that it is gone.
 */
export async function disablePushOnThisDevice(): Promise<void> {
  try {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await getSupabase().from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
    await subscription.unsubscribe();
  } catch {
    // Offline or already gone: the server cleans up on the next send.
  }
}
