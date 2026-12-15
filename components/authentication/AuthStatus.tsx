"use client";

import { useState } from "react";
import { signIn, signOut } from "next-auth/react";

export function AuthStatus({ signedIn, label }: { signedIn: boolean; label: string }) {
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");

  async function changeSession() {
    setStatus("pending");
    try {
      if (signedIn) await signOut();
      else await signIn("github");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="text-right">
      <button
        type="button"
        onClick={changeSession}
        disabled={status === "pending"}
        className="min-h-10 px-4 text-sm font-medium disabled:opacity-60"
      >
        {status === "pending" ? "Connecting…" : label}
      </button>
      {status === "error" && <p role="alert" className="text-sm mb-0">Couldn’t connect. Try again.</p>}
    </div>
  );
}
