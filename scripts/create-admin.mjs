#!/usr/bin/env node
/**
 * Secure Admin Account Creation Script
 * Usage:
 *   Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, ADMIN_PASSWORD in .env.local
 *   Run: npm run create-admin
 *
 * Designed & Developed by Rivexta Technologies (https://rivexta.com)
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
const adminFullName = process.env.ADMIN_FULL_NAME || "NDACDS Administrator";

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local.");
  process.exit(1);
}

if (!adminEmail || !adminPassword) {
  console.error("Error: ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env.local or environment variables.");
  process.exit(1);
}

if (adminPassword.length < 8) {
  console.error("Error: ADMIN_PASSWORD must be at least 8 characters long.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log(`Provisioning admin account for ${adminEmail}...`);

  const { data: existingUsers, error: listError } = await supabase.auth.admin.listUsers();
  if (listError) {
    console.error("Failed to list auth users:", listError.message);
    process.exit(1);
  }

  let userId = existingUsers.users.find((u) => u.email?.toLowerCase() === adminEmail.toLowerCase())?.id;

  if (!userId) {
    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { full_name: adminFullName },
    });

    if (createError || !created.user) {
      console.error("Failed to create admin user:", createError?.message);
      process.exit(1);
    }
    userId = created.user.id;
    console.log(`Created Auth user (${userId}).`);
  } else {
    console.log(`Auth user already exists (${userId}). Updating password & role...`);
    const { error: updateErr } = await supabase.auth.admin.updateUserById(userId, {
      password: adminPassword,
      email_confirm: true,
    });
    if (updateErr) {
      console.error("Failed to update admin password:", updateErr.message);
      process.exit(1);
    }
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        id: userId,
        role: "admin",
        full_name: adminFullName,
        email: adminEmail,
        is_active: true,
      },
      { onConflict: "id" }
    );

  if (profileError) {
    console.error("Failed to upsert admin profile:", profileError.message);
    process.exit(1);
  }

  console.log(`Admin account ready: ${adminEmail} (role: admin).`);
}

main();
