import EmailPasswordDemo from "./email-password";
import { createSupabaseServerClient } from "../../../../lib/supabase/server-client";

export default async function EmailPasswordLogin() {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    return <EmailPasswordDemo user={user} />;
}