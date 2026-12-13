"use client";

import { useEffect } from "react";

export function RegisterSW() {
  useEffect(() => {
    // Dev builds change constantly; a caching worker there only gets in the way.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
