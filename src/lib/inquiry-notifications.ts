// Server-side only: never import from a client component.
export async function notifyInquiry(kind: "Contact" | "Training", replyTo: string, fields: [string, string][]) {
  const key = process.env.RESEND_API_KEY;
  const to = (process.env.INQUIRY_NOTIFICATION_TO || "nbekele@nasrutechnologies.com").split(",").map(v => v.trim()).filter(Boolean);
  if (!key || !to.length) { console.error("Inquiry notification configuration missing"); return; }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        from: process.env.INQUIRY_NOTIFICATION_FROM || "NASRU Website <notifications@nasrutechnologies.com>",
        to,
        reply_to: replyTo,
        subject: "New NASRU " + kind.toLowerCase() + " inquiry",
        text: "A new " + kind.toLowerCase() + " inquiry has been saved.\n\n" +
          fields.map(([label, value]) => label + ": " + value).join("\n\n") +
          "\n\nReview in the admin dashboard: https://nasrutechnologies.com/admin/" +
          (kind === "Contact" ? "contact-inquiries" : "inquiries")
      })
    });
    if (!response.ok) console.error("Inquiry email rejected", kind, response.status);
  } catch { console.error("Inquiry notification request failed", kind); }
}
