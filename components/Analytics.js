"use client";
import { useEffect } from "react";
import { initAnalytics } from "../lib/analytics";

// Starts PostHog once when the app loads. Renders nothing.
export default function Analytics() {
  useEffect(() => {
    initAnalytics();
  }, []);
  return null;
}
