import { NextResponse } from "next/server";
import { verifyStripeSignature } from "@/lib/billing/stripe-signature";
import { getServerEnv } from "@/lib/env";
import { processStripeWebhookEvent } from "@/server/services/billing.service";

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Stripe webhook secret is not configured" },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  const valid = verifyStripeSignature(
    rawBody,
    signature,
    env.STRIPE_WEBHOOK_SECRET
  );
  if (!valid) {
    return NextResponse.json(
      { error: "Invalid Stripe signature" },
      { status: 400 }
    );
  }

  let event: { id: string; type: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!event.id || !event.type) {
    return NextResponse.json(
      { error: "Missing Stripe event id or type" },
      { status: 400 }
    );
  }

  const result = await processStripeWebhookEvent(event);
  return NextResponse.json({ received: true, duplicate: result.duplicate });
}
