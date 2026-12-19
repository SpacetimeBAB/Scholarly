"use client";

import { useEffect } from "react";
import { getSupabaseClient } from "../../../../lib/supabase/client";

export default function ConfirmedPage() {
    async function redirectAfterConfirmation() {
        const supabase = getSupabaseClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            window.location.replace("/login/email-password");
            return;
        }

        const { data: profile } = await supabase
            .from("profiles")
            .select("has_completed_onboarding")
            .eq("id", user.id)
            .maybeSingle();

        window.location.replace(profile?.has_completed_onboarding ? "/dashboard" : "/login/signup-interests");
    }

    useEffect(() => {
        localStorage.setItem("email-confirmed", Date.now().toString());
        redirectAfterConfirmation();
    }, []);

    return <p> Email confirmed. Redirecting...</p>;
}