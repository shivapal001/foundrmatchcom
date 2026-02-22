// netlify/functions/submit-profile.js
const { getStore } = require("@netlify/blobs");
const { v4: uuidv4 } = require("uuid");

const ADMIN_EMAIL = "webloom.in00@gmail.com";
const RESEND_API_KEY = process.env.RESEND_API_KEY;

// Send email via Resend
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
    const data = JSON.parse(event.body);

    // Validate required fields
    const required = ["name", "email", "location", "role", "skills", "experience", "stage", "commitment", "lookingFor"];
    for (const field of required) {
      if (!data[field] || (Array.isArray(data[field]) && data[field].length === 0)) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: `${field} is required` }) };
      }
    }

    const store = getStore("profiles");

    // Check duplicate email
    const existingKeys = await store.list();
    for (const { key } of existingKeys.blobs) {
      const existing = JSON.parse(await store.get(key));
      if (existing.email?.toLowerCase() === data.email.toLowerCase()) {
        return { statusCode: 409, headers, body: JSON.stringify({ error: "A profile with this email already exists." }) };
      }
    }

    const id = uuidv4();
    const profile = {
      id,
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      location: data.location.trim(),
      role: data.role,
      skills: Array.isArray(data.skills) ? data.skills : [data.skills],
      experience: data.experience,
      stage: data.stage,
      industry: data.industry || "",
      commitment: data.commitment,
      lookingFor: data.lookingFor,
      bio: data.bio || "",
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    await store.set(id, JSON.stringify(profile));

    // ── EMAIL 1: Notify admin ──
    await sendEmail({
      to: ADMIN_EMAIL,
      subject: `🆕 New profile: ${profile.name} (${profile.role})`,
      html: `
        <div style="font-family:Inter,sans-serif;background:#000;color:#fff;padding:40px;max-width:600px;margin:0 auto">
          <div style="font-size:11px;letter-spacing:3px;color:#555;text-transform:uppercase;margin-bottom:20px">foundrMatch · new profile</div>
          <h1 style="font-size:28px;font-weight:900;letter-spacing:-1px;margin:0 0 4px">${profile.name}</h1>
          <p style="color:#888;font-size:14px;margin:0 0 32px">${profile.email} · ${profile.location}</p>

          <table style="width:100%;border-collapse:collapse">
            ${row("Role", profile.role)}
            ${row("Skills", profile.skills.join(", "))}
            ${row("Experience", profile.experience)}
            ${row("Startup Stage", profile.stage)}
            ${row("Industry", profile.industry || "—")}
            ${row("Commitment", profile.commitment)}
            ${row("Looking For", profile.lookingFor)}
          </table>

          ${profile.bio ? `
          <div style="margin-top:24px;padding:20px;background:#111;border-left:3px solid #333">
            <div style="font-size:10px;color:#555;text-transform:uppercase;letter-spacing:2px;margin-bottom:8px">Bio / What they're building</div>
            <p style="color:#ccc;font-size:14px;line-height:1.6;margin:0">${profile.bio}</p>
          </div>` : ""}

          <div style="margin-top:32px;padding-top:24px;border-top:1px solid #222">
            <p style="color:#555;font-size:12px;margin:0">Submitted on ${new Date(profile.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>
            <a href="${process.env.SITE_URL || "https://yoursite.netlify.app"}/admin/" style="display:inline-block;margin-top:16px;background:#fff;color:#000;padding:12px 24px;text-decoration:none;font-weight:700;font-size:13px">view in admin panel →</a>
          </div>
        </div>
      `,
    });

    // ── EMAIL 2: Confirmation to user ──
    await sendEmail({
      to: profile.email,
      subject: `hey ${profile.name.split(" ")[0]} — your FoundrMatch profile is live 🚀`,
      html: `
        <div style="font-family:Inter,sans-serif;background:#000;color:#fff;padding:40px;max-width:600px;margin:0 auto">
          <div style="font-size:11px;letter-spacing:3px;color:#555;text-transform:uppercase;margin-bottom:20px">foundrMatch</div>
          <h1 style="font-size:32px;font-weight:900;letter-spacing:-1.5px;margin:0 0 20px">hi ${profile.name.split(" ")[0]}. your profile is in.</h1>

          <p style="color:#aaa;font-size:15px;line-height:1.7;margin:0 0 24px">
            we've received your profile and our team will review it shortly. when we find a strong match, we'll introduce you directly via email.
          </p>

          <div style="padding:24px;background:#0f0f0f;border:1px solid #222;margin-bottom:32px">
            <div style="font-size:10px;color:#555;text-transform:uppercase;letter-spacing:2px;margin-bottom:16px">your profile summary</div>
            <table style="width:100%;border-collapse:collapse">
              ${row("Role", profile.role)}
              ${row("Skills", profile.skills.join(", "))}
              ${row("Commitment", profile.commitment)}
              ${row("Looking For", profile.lookingFor)}
            </table>
          </div>

          <p style="color:#555;font-size:13px;line-height:1.6;margin:0 0 8px">
            in the meantime — share FoundrMatch with fellow founders who are also looking. the more quality profiles we have, the better the matches.
          </p>

          <div style="margin-top:32px;padding-top:24px;border-top:1px solid #1a1a1a">
            <p style="color:#333;font-size:11px;margin:0">ty for the trust. love, FoundrMatch team.</p>
          </div>
        </div>
      `,
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ success: true, message: "Profile submitted successfully!", id }),
    };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Server error. Please try again." }) };
  }
};

function row(label, value) {
  return `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #1a1a1a;font-size:10px;color:#555;text-transform:uppercase;letter-spacing:1.5px;width:140px;vertical-align:top">${label}</td>
      <td style="padding:10px 0;border-bottom:1px solid #1a1a1a;font-size:14px;color:#ccc">${value}</td>
    </tr>`;
}
