import "server-only";

import { getFirebaseAdminAuth } from "@/lib/firebase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function finishFirebaseDeletion(uid: string): Promise<boolean> {
  try {
    const auth = await getFirebaseAdminAuth();
    await auth.deleteUser(uid).catch((error: { code?: string }) => {
      if (error.code !== "auth/user-not-found") throw error;
    });
    const { error } = await getSupabaseServerClient().from("account_tombstones")
      .update({ firebase_pending_uid: null }).eq("firebase_pending_uid", uid);
    return !error;
  } catch {
    console.error("[Account] Firebase cleanup pending.");
    return false;
  }
}
