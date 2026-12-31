// MailerLite group "AI Movie Offer - Prompt Buyers".
const BUYERS_GROUP_ID = "208333916822570984";

/**
 * Adds a buyer to the MailerLite buyers group. Never throws: a MailerLite
 * problem must not hold back the buyer's download email.
 */
export async function addBuyerToMailerLite(buyer: { email: string; name?: string }) {
  const apiKey = process.env.MAILERLITE_API_KEY?.trim();
  if (!apiKey) {
    console.warn("MailerLite skipped: API key is missing.");
    return;
  }

  try {
    // Creates or updates the subscriber without removing them from other groups.
    // No status is sent, so someone who unsubscribed stays unsubscribed.
    const response = await fetch("https://connect.mailerlite.com/api/subscribers", {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email: buyer.email,
        ...(buyer.name ? { fields: { name: buyer.name } } : {}),
        groups: [BUYERS_GROUP_ID],
      }),
    });
    if (!response.ok) console.error("MailerLite rejected a buyer:", response.status);
  } catch {
    console.error("MailerLite request failed.");
  }
}
