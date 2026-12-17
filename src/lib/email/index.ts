import "server-only";
import { getServerEnv } from "@/lib/env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSendResult {
  delivered: boolean;
  provider: "resend" | "console";
  error?: string;
}

/**
 * Provider-abstracted transactional email sender.
 * Uses Resend HTTP API when RESEND_API_KEY is configured; falls back to
 * structured server logging in development without faking delivery.
 */
export async function sendEmail(
  message: EmailMessage
): Promise<EmailSendResult> {
  const env = getServerEnv();

  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "development") {
      console.info(
        `[Email:console] To=${message.to} Subject="${message.subject}"\n${message.text}`
      );
    }
    return { delivered: false, provider: "console" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      return {
        delivered: false,
        provider: "resend",
        error: `Resend error (${response.status}): ${body}`,
      };
    }

    return { delivered: true, provider: "resend" };
  } catch (error) {
    return {
      delivered: false,
      provider: "resend",
      error: error instanceof Error ? error.message : "Unknown email error",
    };
  }
}
