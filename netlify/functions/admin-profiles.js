// netlify/functions/admin-profiles.js
const { getStore } = require("@netlify/blobs");

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, x-admin-key",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };

  // Auth check
  const adminKey = event.headers["x-admin-key"] || event.queryStringParameters?.key;
  const ADMIN_KEY = process.env.ADMIN_KEY || "foundrmatch-admin-2024";
  if (adminKey !== ADMIN_KEY) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };
  }

  const store = getStore("profiles");
  const waitlistStore = getStore("waitlist");

  try {
    if (event.httpMethod === "GET") {
      const action = event.queryStringParameters?.action;

      if (action === "waitlist") {
        const keys = await waitlistStore.list();
        const entries = await Promise.all(keys.blobs.map(async ({ key }) => JSON.parse(await waitlistStore.get(key))));
        entries.sort((a, b) => new Date(b.joinedAt) - new Date(a.joinedAt));
        return { statusCode: 200, headers, body: JSON.stringify({ waitlist: entries, total: entries.length }) };
      }

      // Get all profiles
      const keys = await store.list();
      const profiles = await Promise.all(keys.blobs.map(async ({ key }) => JSON.parse(await store.get(key))));
      profiles.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const stats = {
        total: profiles.length,
        pending: profiles.filter(p => p.status === "pending").length,
        matched: profiles.filter(p => p.status === "matched").length,
        introduced: profiles.filter(p => p.status === "introduced").length,
      };

      return { statusCode: 200, headers, body: JSON.stringify({ profiles, stats }) };
    }

    if (event.httpMethod === "PUT") {
      // Update profile status or notes
      const { id, status, notes, matchedWith } = JSON.parse(event.body);
      const existing = await store.get(id);
      if (!existing) return { statusCode: 404, headers, body: JSON.stringify({ error: "Profile not found" }) };

      const profile = JSON.parse(existing);
      if (status) profile.status = status;
      if (notes !== undefined) profile.adminNotes = notes;
      if (matchedWith !== undefined) profile.matchedWith = matchedWith;
      profile.updatedAt = new Date().toISOString();

      await store.set(id, JSON.stringify(profile));
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, profile }) };
    }

    if (event.httpMethod === "DELETE") {
      const { id } = JSON.parse(event.body);
      await store.delete(id);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Server error" }) };
  }
};
