'use client';

import { FormEvent, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from '../../../../lib/supabase/client';
import styles from './signup-interests.module.css';

type Interest = {
    id: string;
    slug: string;
    label: string;
    image_url: string | null;
};

export default function SignupInterestsPage() {
    const [user, setUser] = useState<User | null>(null);
    const [interests, setInterests] = useState<Interest[]>([]);
    const [selectedInterest, setSelectedInterest] = useState<string | null>(null);
    const [customInterest, setCustomInterest] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const router = useRouter();
    const supabase = getSupabaseClient();

    useEffect(() => {
        async function loadPage() {
            const [{ data: userData, error: userError }, { data: interestData, error: interestError }] = await Promise.all([
                supabase.auth.getUser(),
                supabase.from('research_interests').select('id, slug, label, image_url').order('sort_order'),
            ]);

            if (userError || !userData.user) {
                router.replace('/');
                return;
            }

            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('has_completed_onboarding')
                .eq('id', userData.user.id)
                .maybeSingle();

            if (profileError) {
                setError('Unable to load your onboarding status.');
            } else if (profile?.has_completed_onboarding && new URLSearchParams(window.location.search).get('edit') !== '1') {
                router.replace('/dashboard');
                return;
            }

            if (interestError) {
                setError('Unable to load research interests.');
            } else {
                setInterests(interestData ?? []);
            }

            setUser(userData.user);
            setLoading(false);
        }

        loadPage();
    }, [router, supabase]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!user || (!selectedInterest && !customInterest.trim())) {
            setError('Choose an interest or enter your own.');
            return;
        }

        setSaving(true);
        setError('');

        const { error: profileError } = await supabase
            .from('profiles')
            .update({
                active_interest_id: selectedInterest,
                custom_interest: selectedInterest ? null : customInterest.trim(),
                has_completed_onboarding: true,
            })
            .eq('id', user.id);

        if (profileError) {
            setError('Unable to save your active interest.');
            setSaving(false);
            return;
        }

        const { error: deleteError } = await supabase
            .from('user_interests')
            .delete()
            .eq('user_id', user.id);

        if (deleteError) {
            setError('Unable to update your interests.');
            setSaving(false);
            return;
        }

        const { error: insertError } = await supabase
            .from('user_interests')
            .insert({
                user_id: user.id,
                interest_id: selectedInterest,
                custom_label: selectedInterest ? null : customInterest.trim(),
            });

        if (insertError) {
            setError('Unable to save your interest selection.');
            setSaving(false);
            return;
        }

        router.replace('/dashboard');
    }

    if (loading) {
        return (
            <main className={styles.page}>
                <div className={styles.shell}><p>Loading your interests...</p></div>
            </main>
        );
    }

    return (
        <main className={styles.page}>
            <div className={styles.shell}>
                <header className={styles.header}>
                    <h1>What would you like to explore?</h1>
                </header>

                <form className={styles.form} onSubmit={handleSubmit}>
                    <div className={styles.grid}>
                        {interests.map((interest) => {
                            const selected = selectedInterest === interest.id;

                            return (
                                <button
                                    key={interest.id}
                                    className={`${styles.card} ${selected ? styles.selected : ''}`}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => {
                                        setSelectedInterest(selected ? null : interest.id);
                                        setCustomInterest('');
                                    }}
                                >
                                    <span className={styles.visual} aria-hidden="true">
                                        <span className={styles.visualOrbit} />
                                        <span className={styles.visualMark}>{interest.slug.slice(0, 2).toUpperCase()}</span>
                                    </span>
                                    <span className={styles.check} aria-hidden="true">✓</span>
                                    <span className={styles.label}>{interest.label}</span>
                                </button>
                            );
                        })}
                        <button
                            className={`${styles.card} ${!selectedInterest && customInterest ? styles.selected : ''}`}
                            type="button"
                            aria-pressed={!selectedInterest && Boolean(customInterest)}
                            onClick={() => setSelectedInterest(null)}
                        >
                            <span className={`${styles.visual} ${styles.visualOther}`} aria-hidden="true">
                                <span className={styles.visualOrbit} />
                                <span className={styles.visualMark}>+</span>
                            </span>
                            <span className={styles.check} aria-hidden="true">✓</span>
                            <span className={styles.label}>Other</span>
                        </button>
                    </div>

                    <div className={styles.custom}>
                        <label htmlFor="custom-interest">Your exact research interest</label>
                        <input
                            id="custom-interest"
                            value={customInterest}
                            onChange={(event) => {
                                setCustomInterest(event.target.value);
                                setSelectedInterest(null);
                            }}
                            placeholder="Cosmology & Early Dark Energy"
                            maxLength={120}
                        />
                    </div>

                    {error && <p className={styles.error} role="alert">{error}</p>}
                    <div className={styles.actions}>
                        <button className={styles.submit} type="submit" disabled={saving}>
                            {saving ? 'Saving...' : 'Continue to dashboard'}
                        </button>
                    </div>
                </form>
            </div>
        </main>
    );
}
