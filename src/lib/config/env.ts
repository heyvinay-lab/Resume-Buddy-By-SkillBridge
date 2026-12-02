import "server-only";

export interface IntegrationStatus {
  firebaseClientConfigured: boolean;
  firebaseAdminConfigured: boolean;
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  groqConfigured: boolean;
}

export function getSupabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
}

export function getFirebaseAdminEnv(): {
  projectId: string | undefined;
  clientEmail: string | undefined;
  privateKey: string | undefined;
} {
  return {
    projectId:
      process.env.FIREBASE_ADMIN_PROJECT_ID ||
      process.env.FIREBASE_PROJECT_ID ||
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    clientEmail:
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL ||
      process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: (
      process.env.FIREBASE_ADMIN_PRIVATE_KEY ||
      process.env.FIREBASE_PRIVATE_KEY
    )?.replace(/\\n/g, "\n"),
  };
}

/**
 * Reports whether phase providers have environment configuration present.
 * Server secrets are only inspected on the server; secret values are never returned.
 */
export function getIntegrationStatus(): IntegrationStatus {
  const adminEnv = getFirebaseAdminEnv();
  return {
    firebaseClientConfigured: Boolean(
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    ),
    firebaseAdminConfigured: Boolean(
      adminEnv.projectId && adminEnv.clientEmail && adminEnv.privateKey
    ),
    supabaseConfigured: Boolean(
      getSupabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY
    ),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    groqConfigured: Boolean(process.env.GROQ_API_KEY),
  };
}
