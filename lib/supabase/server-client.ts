import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getServerEnv } from "../../src/lib/env";

function getEnvironmentVariable() {
    const { supabaseUrl, supabaseKey } = getServerEnv();
    return { supabaseUrl, supabaseKey };
}

export async function createSupabaseServerClient() {
    const { supabaseUrl, supabaseKey } = getEnvironmentVariable();
    const cookieStore = await cookies();

    return createServerClient(supabaseUrl, supabaseKey, {
        cookies: {
            getAll() {
                return cookieStore.getAll();
            },
            setAll(cookiesToSet) {
                try {
                    cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
                } catch {
                    // Called from a Server Component, where cookies are read-only; the proxy refreshes the session.
                }
            },
        },
    });
}