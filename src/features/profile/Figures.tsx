'use client';

// Figures: the student's pictures with captions, numbered like figures in a paper.
/* eslint-disable @next/next/no-img-element -- pictures are local data URLs, which next/image can't optimise */
import { useState } from 'react';
import { MAX_FIGURES, updateFigures, type Figure } from '../../storage/profile';
import { useSync } from '../account/syncStore';
import Blank from './Blank';
import styles from './Profile.module.css';

const MAX_SIDE = 1000;

// Shrinks a picture before saving; redrawing it also strips camera data such as the GPS location.
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no canvas');
  context.fillStyle = '#fff'; // transparent PNGs would turn black as JPEG
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

export default function Figures({ figures }: { figures: Figure[] }) {
  const [problem, setProblem] = useState('');
  const [adding, setAdding] = useState(false); // true while a picture is being read and shrunk
  const [added, setAdded] = useState<string | null>(null); // the picture just added, to show it reaching the account
  const { account, paper: saving } = useSync();

  async function addPicture(file: File | undefined) {
    if (!file) return;
    setProblem('');
    setAdding(true);
    let image: string;
    try {
      image = await shrink(file);
    } catch {
      setProblem('That file couldn’t be read as a picture. Try a JPG or PNG.');
      return;
    } finally {
      setAdding(false);
    }
    const id = crypto.randomUUID();
    try {
      updateFigures((all) => [...all, { id, image, caption: '' }].slice(0, MAX_FIGURES));
      setAdded(id);
    } catch {
      setProblem('This browser is out of space, so the picture wasn’t saved.');
    }
  }

  function save(change: (all: Figure[]) => Figure[]) {
    try { updateFigures(change); setProblem(''); } catch { setProblem('This browser is out of space, so that change wasn’t saved.'); }
  }

  return (
    <>
      <div className={styles.figures}>
        {figures.map((figure, index) => (
          <figure key={figure.id}>
            <img src={figure.image} alt={figure.caption || `Figure ${index + 1}`} />
            <figcaption>
              <b>Figure {index + 1}.</b>{' '}
              <Blank label={`Caption for figure ${index + 1}`} value={figure.caption} placeholder="what is this showing?" maxLength={200}
                onChange={(caption) => save((all) => all.map((f) => (f.id === figure.id ? { ...f, caption } : f)))} />
            </figcaption>
            {account && added === figure.id && saving !== 'saved' && (saving === 'saving'
              ? <p className={styles.uploading} role="status">Saving to your account…</p>
              : <p className={styles.error} role="alert">Couldn’t save this picture to your account. It’s on this device and we’ll try again.</p>)}
            <button type="button" className={styles.remove} onClick={() => save((all) => all.filter((f) => f.id !== figure.id))}>Remove figure {index + 1}</button>
          </figure>
        ))}
        {figures.length < MAX_FIGURES && (
          <label className={`${styles.drop} ${adding ? styles.busy : ''}`} aria-busy={adding}>
            <input type="file" accept="image/*" className="sr-only" disabled={adding} onChange={(event) => { void addPicture(event.target.files?.[0]); event.target.value = ''; }} />
            <span role="status">{adding ? 'Adding your picture…' : '+ Add a picture'}</span>
            <small>A project, a plot, a build, your lab notebook</small>
          </label>
        )}
      </div>
      {problem && <p className={styles.error} role="alert">{problem}</p>}
    </>
  );
}
