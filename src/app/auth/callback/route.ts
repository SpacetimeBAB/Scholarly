import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server-client";

export async function GET(request: Request) {
    const requestUrl = new URL(request.url);
    const code = requestUrl.searchParams.get("code");

    if (!code) {
        return NextResponse.redirect(
            new URL("/login?error=invalid_confirmation", requestUrl.origin)
        );
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
        return NextResponse.redirect(
            new URL("/login?error=confirmation_failed", requestUrl.origin)
        );
    }

    // Password reset links ask for the new-password screen; nothing else is allowed, so this can't redirect off-site.
    const next = requestUrl.searchParams.get("next") === "/login/new-password" ? "/login/new-password" : "/dashboard";
    return NextResponse.redirect(new URL(next, requestUrl.origin));
}