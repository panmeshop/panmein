declare global {
  interface Window {
    AutoUpi?: { open(options: { url: string; onSuccess: () => void; onFailure: () => void }): void };
  }
}

// Each provider ships its own checkout.js bound to its origin; swap script when the provider changes.
const SCRIPTS = { autoupi2: "https://autoupi.in/checkout.js", autoupi3: "https://pg.autoupi.in/checkout.js" } as const;
type Hosted = keyof typeof SCRIPTS;
let scriptReady: Promise<void> | undefined;
let loadedFor: Hosted | undefined;
export function loadAutoUpi2Checkout(gateway: Hosted = "autoupi2") {
  if (loadedFor !== gateway) {
    document.querySelectorAll("script[data-autoupi-checkout]").forEach((el) => el.remove());
    delete window.AutoUpi; scriptReady = undefined; loadedFor = gateway;
  }
  if (window.AutoUpi) return Promise.resolve();
  if (scriptReady) return scriptReady;
  scriptReady = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPTS[gateway];
    script.dataset.autoupiCheckout = gateway;
    script.async = true;
    script.onload = () => window.AutoUpi ? resolve() : reject(new Error("Payment checkout unavailable"));
    script.onerror = () => { script.remove(); scriptReady = undefined; reject(new Error("Payment checkout unavailable")); };
    document.head.appendChild(script);
  });
  return scriptReady;
}

export async function openAutoUpi2Checkout(url: string, confirm: () => void, gateway: Hosted = "autoupi2") {
  await loadAutoUpi2Checkout(gateway);
  if (!window.AutoUpi) throw new Error("Payment checkout unavailable");
  window.AutoUpi.open({ url, onSuccess: confirm, onFailure: confirm });
}