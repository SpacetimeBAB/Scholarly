import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server-client";
import { afterLogin } from "../../../features/auth/next";

export async function GET(request: Request) {
    const requestUrl = new URL(request.url);
    const code = requestUrl.searchParams.get("code");
    // Only the new-password screen, the profile or the dashboard, so this can't redirect off-site.
    const asked = requestUrl.searchParams.get("next");
    const next = asked === "/login/new-password" ? asked : afterLogin(asked);

    if (!code) {
        // Emailed links carry the sign-in after "#", which only the browser can read (it is kept through this redirect).
        const target = requestUrl.searchParams.has("error") ? "/login?error=invalid_confirmation" : `/auth/finish?next=${next}`;
        return NextResponse.redirect(new URL(target, requestUrl.origin));
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
        return NextResponse.redirect(
            new URL("/login?error=confirmation_failed", requestUrl.origin)
        );
    }

    return NextResponse.redirect(new URL(next, requestUrl.origin));
}