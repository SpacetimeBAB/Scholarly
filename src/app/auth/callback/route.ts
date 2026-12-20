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

    return NextResponse.redirect(new URL("/dashboard", requestUrl.origin));
}