"use client";

import { User } from "@supabase/supabase-js";
import { useState } from "react";
import "../login-styles.css";
import Link from 'next/link';
import Image from 'next/image';
import { useEffect } from 'react';
import { getSupabaseClient } from "../../../../lib/supabase/client";


type EmailPasswordDemoProps = {
  user: User | null;
};

type Mode = "signIn" | "signUp" | "confirmation";

export function redirectToInterests() {
    const interestUrl = "/login/signup-interests";
    window.location.replace(interestUrl);
}

async function redirectAfterAuthentication() {
    const supabase = getSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return;
    }

    const { data: profile } = await supabase
        .from("profiles")
        .select("has_completed_onboarding")
        .eq("id", user.id)
        .maybeSingle();

    window.location.replace(profile?.has_completed_onboarding ? "/dashboard" : "/login/signup-interests");
}

export default function EmailPasswordDemo({ user }: EmailPasswordDemoProps) {
   const [mode, setMode] = useState<Mode>("signIn");
   const [email, setEmail] = useState("");
   const [name, setName] = useState("");
   const [password, setPassword] = useState("");
   const supabase = getSupabaseClient();

    useEffect(() => {
        if (user) {
            redirectAfterAuthentication();
        }
    }, [user]);

    useEffect(() => {
        if (mode !== "confirmation") {
            return;
        }

        function handleStorageChange(event: StorageEvent) {
            if (event.key === "email-confirmed") {
                redirectToInterests();
            }
        }

        window.addEventListener("storage", handleStorageChange);

        return () => {
            window.removeEventListener("storage", handleStorageChange);
        };
    }, [mode]);

   async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (mode === "signUp") {
         const { error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    name: name.trim(),
                },
                emailRedirectTo: `${window.location.origin}/auth/callback`,
              },
         });
         if (error) {
            console.error("Error signing up:", error);
         } else {
            console.log("Sign-up successful! Please check your email for confirmation.");
            setMode("confirmation");
         }
      } else {
         const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
         });
         if (error) {
            console.error("Error signing in:", error);
         } else {
            console.log("Sign-in successful!");
            await redirectAfterAuthentication();
         }
      }
   }

   return (
        <main className="loginPage">
          <Link href="/">
          <Image
            id="logo"
            src="/images/scholarly_trans.png"
            alt="Scholarly logo"
            width={115}
            height={100}
            priority
            className="logo"
          />
        </Link>

            {mode === "confirmation" ? (
                <section className="confirmationState" aria-live="polite">
                    <span className="spinner" aria-hidden="true" />
                    <h2>Awaiting email confirmation</h2>
                    <p>Check your email to confirm your account.</p>
                </section>
            ) : (
                <form className="box" onSubmit={handleSubmit}>
                    <div className="formHeader">
                        <span className="formEyebrow">{user ? "Account" : "Get started"}</span>
                        <h2>{mode === "signUp" ? "Create your account" : "Welcome back"}</h2>
                    </div>

                    {mode === "signUp" && (
                        <div className="fieldGroup">
                        <label htmlFor="name">Full Name</label>
                        <input
                            id="name"
                            name="name"
                            type="text"
                            placeholder="John Doe"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            autoComplete="name"
                            required
                        />
                    </div>
                    )}
                    
                    <div className="fieldGroup">
                        <label htmlFor="email">Email address</label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="email"
                            required
                        />
                    </div>

                    <div className="fieldGroup">
                        <label htmlFor="password">Password</label>
                        <input
                            id="password"
                            name="password"
                            type="password"
                            placeholder="At least 6 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete={mode === "signUp" ? "new-password" : "current-password"}
                            minLength={6}
                            required
                        />
                    </div>

                    

                    <button className="submitButton" type="submit">
                        {mode === "signUp" ? "Create account" : "Sign in"}
                        <span aria-hidden="true">-&gt;</span>
                    </button>

                    <p className="modePrompt">
                        {mode === "signUp" ? "Already have an account?" : "New to Scholarly?"}{" "}
                        <button
                            className="modeButton"
                            type="button"
                            onClick={() => setMode(mode === "signUp" ? "signIn" : "signUp")}
                        >
                            {mode === "signUp" ? "Sign In" : "Create Account"}
                        </button>
                    </p>
                </form>
            )}

            <div className="naviLeft">
        
      </div>
        </main>
   )
}

