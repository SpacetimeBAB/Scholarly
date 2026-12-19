'use client';

// AreaSwitcher: the "Researching: <field> ▾" control that switches between several research areas at once.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { currentUserId } from '../../lib/data/library';
import { updateLocalState } from '../../lib/local/store';
import { useLocalState } from '../../lib/local/useLocalState';
import { useDashboardProfile } from './dashboard-data';
import styles from './AreaSwitcher.module.css';

export default function AreaSwitcher() {
  const profile = useDashboardProfile().data;
  const local = useLocalState();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const active = profile?.interestLabel && profile.interestLabel !== 'Choose an interest' ? profile.interestLabel : null;
  // Always include the active area so account users with a preset interest still see it in the list.
  const areas = [...new Set([...(active ? [active] : []), ...local.areas])];

  // Makes `area` the active research area (account: profile row; local mode: browser store) and refreshes views.
  async function choose(area: string) {
    setError('');
    updateLocalState((state) => ({ ...state, areas: [...new Set([area, ...state.areas])].slice(0, 8), activeArea: area }));
    if (await currentUserId()) {
      const supabase = getSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      const { error: updateError } = await supabase.from('profiles').update({ custom_interest: area }).eq('id', user!.id);
      if (updateError) { setError('Unable to switch your research area.'); return; }
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
    }
    setOpen(false);
    setDraft('');
  }

  function add() {
    const value = draft.trim().replace(/\s+/g, ' ');
    if (value.length < 2 || value.length > 100) { setError('Use 2 to 100 characters.'); return; }
    void choose(value);
  }

  return (
    <div className={styles.wrap}>
      <span className={styles.label}>Researching:</span>
      <button type="button" className={styles.trigger} aria-expanded={open} aria-haspopup="true" data-testid="area-switcher" onClick={() => setOpen((value) => !value)}>
        {active ?? 'Choose a research area'} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className={styles.menu} role="group" aria-label="Research areas">
          {areas.map((area) => (
            <button key={area} type="button" className={`${styles.option} ${area === active ? styles.current : ''}`} onClick={() => void choose(area)}>{area}</button>
          ))}
          <form className={styles.add} onSubmit={(event) => { event.preventDefault(); add(); }}>
            <label htmlFor="new-area" className="sr-only">Add a research area</label>
            <input id="new-area" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Add an area, e.g. dark energy" maxLength={100} />
            <button type="submit">Add</button>
          </form>
          {error && <p className={styles.error} role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
