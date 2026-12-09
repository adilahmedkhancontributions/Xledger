"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { useSettings } from "./ui/Money";
import { useToast } from "./ui/Toast";
import { moneyFmt, whatsappLink } from "@/lib/meta";

export function ReminderButton({
  name,
  phone,
  lines,
  className = "btn btn-soft btn-sm",
  label = "Remind",
}: {
  name: string;
  phone: string | null;
  lines: { title: string; remaining: number }[];
  className?: string;
  label?: string;
}) {
  const { org, countryCode, currency } = useSettings();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const open = lines.filter((l) => l.remaining > 0);
  const total = open.reduce((s, l) => s + l.remaining, 0);
  if (!total) return null;

  const first = name.split(" ")[0];
  const detail = open.map((l) => `• ${l.title}: ${moneyFmt(l.remaining, currency)}`).join("\n");
  const text = `Hi ${first}, a friendly reminder from ${org} 👋\n\nYou have ${moneyFmt(total, currency)} pending:\n${detail}\n\nPlease settle when you can. Thank you!`;
  const link = whatsappLink(phone, countryCode, text);

  if (link) {
    return (
      <a href={link} target="_blank" rel="noopener noreferrer" className={className}>
        <MessageCircle className="h-3.5 w-3.5" />
        {label}
      </a>
    );
  }
  return (
    <button
      type="button"
      className={className}
      title="No phone number saved — copy the message instead"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        toast("Reminder copied — paste it anywhere");
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
