import { chromium, type Browser } from "playwright";
import type { GuardProxy } from "./proxy.ts";

/** Startet Chromium so, dass kein Verkehr am Proxy vorbeigeht. */
export function launchGuardedBrowser(proxy: GuardProxy): Promise<Browser> {
  return chromium.launch({
    // Chromium umgeht Proxys bei localhost und 169.254.x.x von sich aus. "<-loopback>" schaltet das ab.
    proxy: { server: proxy.url, bypass: "<-loopback>" },
    // WebRTC nutzt sonst UDP und damit keinen Proxy.
    args: ["--force-webrtc-ip-handling-policy=disable_non_proxied_udp"],
  });
}
