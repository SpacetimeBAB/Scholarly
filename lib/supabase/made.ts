// Says when the browser's account client has been made, without loading the Supabase library itself.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

type Listener = (client: SupabaseClient<Database>) => void;

let made: SupabaseClient<Database> | null = null;
const listeners = new Set<Listener>();

export function announceClient(client: SupabaseClient<Database>) {
    made = client;
    listeners.forEach((listener) => listener(client));
}

// The client, for code that only runs once someone is signed in (so it has been made by then).
export function madeClient(): SupabaseClient<Database> {
    if (!made) throw new Error("The account client has not been made");
    return made;
}

// Runs `listener` once the client exists (at once if it already does). Returns a way to stop waiting.
export function onClientMade(listener: Listener): () => void {
    if (made) listener(made);
    else listeners.add(listener);
    return () => { listeners.delete(listener); };
}
