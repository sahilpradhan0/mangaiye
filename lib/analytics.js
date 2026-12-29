// PostHog analytics. Safe to leave without a key: every function then does nothing.
//
// Privacy rules for this file:
//  - Never send customer names, phone numbers, addresses, notes or the order text.
//  - Only send counts, totals, a shop's slug and yes/no flags.
//  - Session recording is OFF. The order form contains personal details.
//
// Set these in .env.local (and in Cloudflare Pages -> Settings -> Environment variables):
//   NEXT_PUBLIC_POSTHOG_KEY=phc_xxxxxxxx
//   NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com   (or https://eu.i.posthog.com)
import posthog from "posthog-js";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || "";
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
// Treat the placeholder from .env.example as "not set".
const enabled = () => typeof window !== "undefined" && KEY && !KEY.includes("xxxx");

let started = false;
export function initAnalytics() {
  if (started || !enabled()) return;
  started = true;
  try {
    posthog.init(KEY, {
      api_host: HOST,
      // Sessions and page views. A "session" is tracked automatically by PostHog.
      capture_pageview: "history_change", // also counts in-app page changes
      capture_pageleave: true,
      autocapture: true,
      // No recordings: the order form has customers' personal details.
      disable_session_recording: true,
      // Only create a person profile when we identify someone (we never do). Cheaper and more private.
      person_profiles: "identified_only",
      respect_dnt: true,
    });
  } catch {
    started = false;
  }
}

// track("event_name", { simple: "values" }). Never throws.
export function track(event, props = {}) {
  if (!enabled()) return;
  try {
    initAnalytics();
    // sendBeacon so the event still goes out when the page is about to leave (for example, opening WhatsApp).
    posthog.capture(event, props, { transport: "sendBeacon" });
  } catch {
    /* analytics must never break the app */
  }
}
