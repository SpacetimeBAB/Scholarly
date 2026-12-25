'use client';

// Mist: the sky behind onboarding. With `arriving` its clouds gather and grow toward the student.
// Set `clearing` to fly down through them onto the page below; onCleared fires when they are gone.
import { useEffect, useRef } from 'react';
import { FRAGMENT, VERTEX } from './shader';
import styles from './Mist.module.css';

const SCALE = 0.35; // the mist is soft, so it is drawn small and stretched
const IDLE_FRAME_MS = 1000 / 30; // it drifts slowly, so half the frames are enough until the mouse moves
const ARRIVE_MS = 2000;
const CLEAR_MS = 3200;
const STILL_CLEAR_MS = 1400;
// Mouse screens with motion allowed (and a graphics chip to draw with) get the drifting mist; everything else gets the still blur.
const MOVING = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

export default function Mist({ arriving = false, clearing, onCleared }: { arriving?: boolean; clearing: boolean; onCleared: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const clearFrom = useRef(0); // when the clearing started, 0 while the mist is up
  const done = useRef(onCleared);
  const flyIn = useRef(arriving); // fixed at first sight
  useEffect(() => { done.current = onCleared; });

  // Draws the mist and follows the cursor.
  useEffect(() => {
    const host = root.current;
    const surface = canvas.current;
    if (!host || !surface) return;
    const still = () => host.setAttribute('data-still', '');
    const gl = window.matchMedia(MOVING).matches ? surface.getContext('webgl', { antialias: false, failIfMajorPerformanceCaveat: true }) : null;
    if (!gl) { still(); return; }

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { still(); return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle covers the screen
    const corner = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const u = { res: uniform('res'), mouse: uniform('mouse'), vel: uniform('vel'), time: uniform('time'), arrive: uniform('arrive'), part: uniform('part'), clearing: uniform('clearing') };

    // The cursor is followed with a little lag, which is what makes the mist feel like liquid.
    let target = [-9999, -9999];
    let at = [-9999, -9999];
    let speed = [0, 0];
    let parting = 0;
    let partingTo = 0;
    let frame = 0;
    let movedAt = 0;
    let drawnAt = 0;
    const shownAt = performance.now();
    const move = (event: PointerEvent) => {
      target = [event.clientX * SCALE, (window.innerHeight - event.clientY) * SCALE];
      if (at[0] < -999) at = [...target];
      partingTo = 1;
      movedAt = performance.now();
    };
    const leave = () => { partingTo = 0; };
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const arrive = flyIn.current ? Math.min(1, Math.max(0, now - shownAt) / ARRIVE_MS) : 1;
      const busy = arrive < 1 || now - movedAt < 1500 || clearFrom.current > 0;
      if (!busy && now - drawnAt < IDLE_FRAME_MS - 2) return;
      // How far to ease this frame, so the motion runs at the same pace at any frame rate.
      const step = Math.min(4, drawnAt ? (now - drawnAt) / (1000 / 60) : 1);
      drawnAt = now;
      const ease = (rate: number) => 1 - (1 - rate) ** step;
      const width = Math.round(window.innerWidth * SCALE);
      const height = Math.round(window.innerHeight * SCALE);
      if (surface.width !== width || surface.height !== height) {
        surface.width = width;
        surface.height = height;
        gl.viewport(0, 0, width, height);
      }
      const before = at;
      at = at.map((value, i) => value + (target[i] - value) * ease(0.08));
      speed = speed.map((value, i) => value * (1 - ease(0.08)) + ((at[i] - before[i]) / height / step) * ease(0.08));
      parting += (partingTo - parting) * ease(0.04);
      gl.uniform2f(u.res, width, height);
      gl.uniform2f(u.mouse, at[0], at[1]);
      gl.uniform2f(u.vel, speed[0], speed[1]);
      gl.uniform1f(u.time, now / 1000);
      gl.uniform1f(u.arrive, 1 - (1 - arrive) ** 3);
      gl.uniform1f(u.part, parting);
      gl.uniform1f(u.clearing, clearFrom.current ? Math.min(1, (now - clearFrom.current) / CLEAR_MS) : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const lost = () => { cancelAnimationFrame(frame); still(); };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    surface.addEventListener('webglcontextlost', lost);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      surface.removeEventListener('webglcontextlost', lost);
    };
  }, []);

  // Clears the mist while the page underneath rises to meet the student, then says so.
  useEffect(() => {
    if (!clearing) return;
    const page = document.documentElement;
    const still = root.current?.hasAttribute('data-still') ?? false;
    page.setAttribute('data-landing', still ? 'still' : ''); // the page lands in the same time as the mist clears
    clearFrom.current = performance.now();
    const length = still ? STILL_CLEAR_MS : CLEAR_MS;
    const timer = window.setTimeout(() => done.current(), length);
    return () => {
      window.clearTimeout(timer);
      page.removeAttribute('data-landing');
    };
  }, [clearing]);

  return (
    <div ref={root} className={styles.mist} data-arriving={arriving ? '' : undefined} data-clearing={clearing ? '' : undefined} aria-hidden="true">
      <div className={styles.frost} />
      <canvas ref={canvas} className={styles.canvas} />
      <div className={styles.flat} />
    </div>
  );
}
