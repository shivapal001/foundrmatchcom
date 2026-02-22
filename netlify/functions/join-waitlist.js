// netlify/functions/join-waitlist.js
const { getStore } = require("@netlify/blobs");
const { v4: uuidv4 } = require("uuid");

const ADMIN_EMAIL = "webloom.in00@gmail.com";
const RESEND_API_KEY = process.env.RESEND_API_KEY;

async function sendEmail({ to, subject, html }) {
  if (!RESEND_API_KEY) {
    console.log("⚠️  RESEND_API_KEY not set — skipping email");
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "FoundrMatch <onboarding@resend.dev>",
        to,
        subject,
        html,
      }),
    });
    const result = await res.json();
    if (!res.ok) console.error("Resend error:", result);
    else console.log("✅ Email sent to:", to);
  } catch (err) {
    console.error("Email send failed:", err.message);
  }
}

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };

  try {
    const { email } = JSON.parse(event.body);
    if (!email || !email.includes("@")) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "Valid email required" }) };
    }

    const store = getStore("waitlist");

    // Check duplicate
    const existing = await store.list();
    for (const { key } of existing.blobs) {
      const entry = JSON.parse(await store.get(key));
      if (entry.email?.toLowerCase() === email.toLowerCase()) {
        return { statusCode: 409, headers, body: JSON.stringify({ error: "You're already on the waitlist!" }) };
      }
    }

    const id = uuidv4();
    const entry = { id, email: email.trim().toLowerCase(), joinedAt: new Date().toISOString() };
    await store.set(id, JSON.stringify(entry));

    // ── EMAIL 1: Notify admin ──
    await sendEmail({
      to: ADMIN_EMAIL,
      subject: `📋 New waitlist signup: ${email}`,
      html: `
        <div style="font-family:Inter,sans-serif;background:#000;color:#fff;padding:40px;max-width:500px;margin:0 auto">
          <div style="font-size:11px;letter-spacing:3px;color:#555;text-transform:uppercase;margin-bottom:20px">foundrMatch · waitlist</div>
          <h1 style="font-size:24px;font-weight:900;letter-spacing:-1px;margin:0 0 16px">new waitlist signup</h1>
          <p style="color:#aaa;font-size:15px;margin:0 0 8px"><strong style="color:#fff">${email}</strong> just joined the waitlist.</p>
          <p style="color:#555;font-size:12px;margin-top:24px">${new Date(entry.joinedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>
          <a href="${process.env.SITE_URL || "https://yoursite.netlify.app"}/admin/" style="display:inline-block;margin-top:20px;background:#fff;color:#000;padding:12px 24px;text-decoration:none;font-weight:700;font-size:13px">view waitlist →</a>
        </div>
      `,
    });

    // ── EMAIL 2: Confirmation to user ──
    await sendEmail({
      to: email,
      subject: `you're on the FoundrMatch waitlist ✓`,
      html: `
        <div style="font-family:Inter,sans-serif;background:#000;color:#fff;padding:40px;max-width:600px;margin:0 auto">
          <div style="font-size:11px;letter-spacing:3px;color:#555;text-transform:uppercase;margin-bottom:20px">foundrMatch</div>
          <h1 style="font-size:32px;font-weight:900;letter-spacing:-1.5px;margin:0 0 20px">you're on the list.</h1>
          <p style="color:#aaa;font-size:15px;line-height:1.7;margin:0 0 24px">
            we'll reach out as soon as we're ready to onboard new founders. india first.
          </p>
          <p style="color:#555;font-size:14px;line-height:1.6;margin:0 0 32px">
            in the meantime — if you're ready to create your co-founder profile now, you can jump ahead of the waitlist:
          </p>
          <a href="${process.env.SITE_URL || "https://yoursite.netlify.app"}/#create-profile" style="display:inline-block;background:#fff;color:#000;padding:14px 28px;text-decoration:none;font-weight:800;font-size:14px;letter-spacing:-0.3px">create profile now →</a>
          <div style="margin-top:40px;padding-top:24px;border-top:1px solid #1a1a1a">
            <p style="color:#333;font-size:11px;margin:0">ty. love, FoundrMatch team.</p>
          </div>
        </div>
      `,
    });

    return { statusCode: 200, headers, body: JSON.stringify({ success: true, message: "You're on the list!" }) };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Server error. Please try again." }) };
  }
};
