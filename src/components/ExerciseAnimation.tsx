import { useEffect, useState } from 'react';
import type { ExerciseAnimationId } from '../types';

interface Pt {
  x: number;
  y: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Maps a linear 0..1 cycle (4.0s) into the PDF's recommended resistance tempo:
 * - 0.00..0.55 (2.2s): eccentric lowering (0 -> 1)
 * - 0.55..0.72 (0.7s): bottom / top isometric squeeze (1)
 * - 0.72..0.95 (0.9s): controlled concentric return (1 -> 0)
 * - 0.95..1.00 (0.2s): brief reset pause (0)
 */
function tempoCurve(cycle: number): { progress: number; cue: string } {
  if (cycle < 0.55) {
    return { progress: smoothstep(cycle / 0.55), cue: 'İniş · 2–3 sn' };
  }
  if (cycle < 0.72) {
    return { progress: 1, cue: 'Sık / Tut · 1 sn' };
  }
  if (cycle < 0.95) {
    return { progress: 1 - smoothstep((cycle - 0.72) / 0.23), cue: 'Kalkış · 1 sn' };
  }
  return { progress: 0, cue: 'Kontrol · Nefes' };
}

// Shared single-RAF clock so multiple exercise cards on screen share one timer
const listeners = new Set<(elapsedMs: number) => void>();
let rafId: number | null = null;
let startTime = 0;

function startSharedClock() {
  if (rafId !== null) return;
  startTime = performance.now();
  const tick = (now: number) => {
    const elapsed = now - startTime;
    listeners.forEach((fn) => fn(elapsed));
    if (listeners.size > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  };
  rafId = requestAnimationFrame(tick);
}

function useAnimationCycle(paused: boolean, cycleMs = 4000): number {
  const [cycle, setCycle] = useState(0.35);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || paused) return;

    const handler = (elapsed: number) => {
      setCycle((elapsed % cycleMs) / cycleMs);
    };
    listeners.add(handler);
    startSharedClock();

    return () => {
      listeners.delete(handler);
    };
  }, [paused, cycleMs]);

  return cycle;
}

function DumbbellGraphic({ p, angle = 0 }: { p: Pt; angle?: number }) {
  return (
    <g transform={`translate(${p.x} ${p.y}) rotate(${angle})`}>
      <line x1={-8} y1={0} x2={8} y2={0} stroke="#0F766E" strokeWidth={3} strokeLinecap="round" />
      <rect x={-11} y={-5.5} width={4} height={11} rx={1.5} fill="#0F766E" />
      <rect x={7} y={-5.5} width={4} height={11} rx={1.5} fill="#0F766E" />
    </g>
  );
}

function Limb({
  a,
  b,
  back = false,
  accent = false,
  width = 5.5,
}: {
  a: Pt;
  b: Pt;
  back?: boolean;
  accent?: boolean;
  width?: number;
}) {
  const stroke = accent ? '#0F766E' : back ? '#94A3B8' : '#1E293B';
  return (
    <line
      x1={a.x}
      y1={a.y}
      x2={b.x}
      y2={b.y}
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
    />
  );
}

function Joint({ p, accent = false }: { p: Pt; accent?: boolean }) {
  return <circle cx={p.x} cy={p.y} r={2.6} fill={accent ? '#0F766E' : '#475569'} />;
}

function Head({ p }: { p: Pt }) {
  return <circle cx={p.x} cy={p.y} r={8.5} fill="#0F172A" />;
}

function FloorMat({ x1 = 22, x2 = 198, y = 122 }: { x1?: number; x2?: number; y?: number }) {
  return (
    <g>
      <line x1={x1} y1={y} x2={x2} y2={y} stroke="#CBD5E1" strokeWidth={2} strokeLinecap="round" />
      <rect x={x1 + 14} y={y - 3.5} width={x2 - x1 - 28} height={3.5} rx={1.75} fill="#CCFBF1" />
    </g>
  );
}

function ChairProp({ x = 52, seatY = 88, width = 34 }: { x?: number; seatY?: number; width?: number }) {
  return (
    <g>
      {/* Backrest */}
      <line x1={x} y1={seatY - 26} x2={x} y2={122} stroke="#94A3B8" strokeWidth={3.5} strokeLinecap="round" />
      {/* Seat */}
      <line x1={x} y1={seatY} x2={x + width} y2={seatY} stroke="#64748B" strokeWidth={4} strokeLinecap="round" />
      {/* Front leg */}
      <line x1={x + width - 3} y1={seatY} x2={x + width - 3} y2={122} stroke="#94A3B8" strokeWidth={3.5} strokeLinecap="round" />
    </g>
  );
}

function StepBoxProp({ x = 114, topY = 98, width = 46 }: { x?: number; topY?: number; width?: number }) {
  return (
    <rect
      x={x}
      y={topY}
      width={width}
      height={122 - topY}
      rx={3}
      fill="#E2E8F0"
      stroke="#94A3B8"
      strokeWidth={1.8}
    />
  );
}

function renderExercisePose(id: ExerciseAnimationId, t: number, rawCycle: number) {
  switch (id) {
    case 'goblet_squat': {
      const ankle = { x: 112, y: 120 };
      const knee = lerpPt({ x: 113, y: 92 }, { x: 132, y: 93 }, t);
      const hip = lerpPt({ x: 108, y: 66 }, { x: 93, y: 90 }, t);
      const shoulder = lerpPt({ x: 110, y: 34 }, { x: 105, y: 58 }, t);
      const head = lerpPt({ x: 112, y: 20 }, { x: 109, y: 44 }, t);
      const elbow = lerpPt({ x: 116, y: 51 }, { x: 116, y: 74 }, t);
      const hand = lerpPt({ x: 126, y: 44 }, { x: 125, y: 67 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={hip} b={knee} back />
          <Limb a={knee} b={ankle} back />
          <Limb a={hip} b={knee} accent />
          <Limb a={knee} b={ankle} />
          <Limb a={ankle} b={{ x: 125, y: 120 }} width={4.5} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={elbow} />
          <Limb a={elbow} b={hand} />
          <DumbbellGraphic p={hand} angle={90} />
          <Joint p={hip} accent />
          <Joint p={knee} accent />
        </g>
      );
    }

    case 'rdl': {
      const ankle = { x: 116, y: 120 };
      const knee = lerpPt({ x: 115, y: 91 }, { x: 110, y: 93 }, t);
      const hip = lerpPt({ x: 112, y: 66 }, { x: 92, y: 68 }, t);
      const shoulder = lerpPt({ x: 113, y: 34 }, { x: 133, y: 54 }, t);
      const head = lerpPt({ x: 115, y: 20 }, { x: 146, y: 48 }, t);
      const hand = lerpPt({ x: 118, y: 68 }, { x: 130, y: 92 }, t);
      const elbow = lerpPt({ x: 115, y: 51 }, { x: 132, y: 73 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={hip} b={knee} accent />
          <Limb a={knee} b={ankle} />
          <Limb a={ankle} b={{ x: 129, y: 120 }} width={4.5} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={elbow} />
          <Limb a={elbow} b={hand} />
          <DumbbellGraphic p={hand} />
          <Joint p={hip} accent />
        </g>
      );
    }

    case 'reverse_lunge': {
      const fAnkle = { x: 134, y: 120 };
      const fKnee = lerpPt({ x: 132, y: 91 }, { x: 139, y: 95 }, t);
      const hip = lerpPt({ x: 124, y: 66 }, { x: 112, y: 90 }, t);
      const bKnee = lerpPt({ x: 120, y: 92 }, { x: 100, y: 114 }, t);
      const bAnkle = lerpPt({ x: 118, y: 120 }, { x: 76, y: 118 }, t);
      const shoulder = lerpPt({ x: 124, y: 35 }, { x: 114, y: 58 }, t);
      const head = lerpPt({ x: 125, y: 21 }, { x: 116, y: 44 }, t);
      const hand = lerpPt({ x: 126, y: 64 }, { x: 118, y: 86 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={hip} b={bKnee} back />
          <Limb a={bKnee} b={bAnkle} back />
          <Limb a={hip} b={fKnee} accent />
          <Limb a={fKnee} b={fAnkle} />
          <Limb a={fAnkle} b={{ x: 146, y: 120 }} width={4.5} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={hand} />
          <Joint p={hip} accent />
          <Joint p={fKnee} accent />
        </g>
      );
    }

    case 'glute_bridge': {
      const head = { x: 46, y: 111 };
      const shoulder = { x: 64, y: 115 };
      const hip = lerpPt({ x: 108, y: 116 }, { x: 108, y: 87 }, t);
      const knee = lerpPt({ x: 138, y: 85 }, { x: 142, y: 83 }, t);
      const ankle = { x: 158, y: 118 };
      const hand = { x: 106, y: 118 };
      return (
        <g>
          <FloorMat />
          <Limb a={shoulder} b={hand} back width={4.5} />
          <Limb a={shoulder} b={hip} width={7} accent />
          <Limb a={hip} b={knee} accent />
          <Limb a={knee} b={ankle} />
          <Limb a={ankle} b={{ x: 170, y: 118 }} width={4.5} />
          <Head p={head} />
          <Joint p={hip} accent />
          {/* Upward motion guide */}
          <path
            d="M108 75 L108 62 M103 67 L108 62 L113 67"
            fill="none"
            stroke="#0F766E"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.4 + 0.6 * t}
          />
        </g>
      );
    }

    case 'calf_raise': {
      const lift = t * 14;
      const toe = { x: 122, y: 104 };
      const heel = { x: 108, y: 104 - lift };
      const knee = { x: 114, y: 76 - lift };
      const hip = { x: 111, y: 50 - lift };
      const shoulder = { x: 112, y: 26 - lift * 0.85 };
      const head = { x: 114, y: 14 - lift * 0.7 };
      return (
        <g>
          <FloorMat />
          <StepBoxProp x={88} topY={104} width={44} />
          <Limb a={toe} b={heel} width={4.5} accent />
          <Limb a={heel} b={knee} accent />
          <Limb a={knee} b={hip} />
          <Limb a={hip} b={shoulder} width={7} />
          <Limb a={shoulder} b={{ x: 112, y: 52 - lift }} width={4.5} />
          <Head p={head} />
          <Joint p={heel} accent />
        </g>
      );
    }

    case 'plank': {
      const breath = Math.sin(rawCycle * Math.PI * 2) * 1.8;
      const elbow = { x: 152, y: 116 };
      const hand = { x: 170, y: 116 };
      const shoulder = { x: 150, y: 88 + breath * 0.5 };
      const head = { x: 168, y: 84 + breath * 0.4 };
      const hip = { x: 104, y: 94 + breath };
      const ankle = { x: 54, y: 116 };
      return (
        <g>
          <FloorMat />
          {/* Straight alignment guide line */}
          <line
            x1={52}
            y1={104}
            x2={166}
            y2={78}
            stroke="#0F766E"
            strokeWidth={1.2}
            strokeDasharray="4 4"
            opacity={0.45}
          />
          <Limb a={elbow} b={hand} width={5} />
          <Limb a={shoulder} b={elbow} />
          <Limb a={ankle} b={hip} />
          <Limb a={hip} b={shoulder} width={7} accent />
          <Head p={head} />
          <Joint p={hip} accent />
          <circle
            cx={126}
            cy={91 + breath}
            r={9 + Math.sin(rawCycle * Math.PI * 2) * 2.5}
            fill="none"
            stroke="#0F766E"
            strokeWidth={1.5}
            opacity={0.45}
          />
        </g>
      );
    }

    case 'pushup': {
      const hand = { x: 158, y: 118 };
      const ankle = { x: 52, y: 118 };
      const shoulder = lerpPt({ x: 154, y: 74 }, { x: 156, y: 104 }, t);
      const elbow = lerpPt({ x: 156, y: 96 }, { x: 141, y: 105 }, t);
      const hip = lerpPt({ x: 104, y: 95 }, { x: 104, y: 111 }, t);
      const head = lerpPt({ x: 171, y: 67 }, { x: 173, y: 98 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={ankle} b={hip} />
          <Limb a={hip} b={shoulder} width={7} />
          <Limb a={shoulder} b={elbow} accent />
          <Limb a={elbow} b={hand} accent />
          <Head p={head} />
          <Joint p={elbow} accent />
        </g>
      );
    }

    case 'single_arm_row': {
      const hip = { x: 96, y: 74 };
      const shoulder = { x: 136, y: 62 };
      const head = { x: 152, y: 55 };
      const supportHand = { x: 148, y: 88 };
      const knee1 = { x: 96, y: 98 };
      const ankle1 = { x: 92, y: 120 };
      const knee2 = { x: 80, y: 98 };
      const ankle2 = { x: 74, y: 120 };
      const rowElbow = lerpPt({ x: 136, y: 85 }, { x: 118, y: 54 }, t);
      const rowHand = lerpPt({ x: 136, y: 107 }, { x: 122, y: 74 }, t);
      return (
        <g>
          <FloorMat />
          <ChairProp x={140} seatY={88} width={32} />
          <Limb a={hip} b={knee2} back />
          <Limb a={knee2} b={ankle2} back />
          <Limb a={shoulder} b={supportHand} back />
          <Limb a={hip} b={knee1} />
          <Limb a={knee1} b={ankle1} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={rowElbow} accent />
          <Limb a={rowElbow} b={rowHand} accent />
          <DumbbellGraphic p={rowHand} />
          <Joint p={rowElbow} accent />
        </g>
      );
    }

    case 'shoulder_press': {
      const hip = { x: 110, y: 76 };
      const shoulderL = { x: 98, y: 46 };
      const shoulderR = { x: 122, y: 46 };
      const head = { x: 110, y: 31 };
      const elbowL = lerpPt({ x: 82, y: 52 }, { x: 93, y: 27 }, t);
      const handL = lerpPt({ x: 81, y: 34 }, { x: 97, y: 12 }, t);
      const elbowR = lerpPt({ x: 138, y: 52 }, { x: 127, y: 27 }, t);
      const handR = lerpPt({ x: 139, y: 34 }, { x: 123, y: 12 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={{ x: 103, y: 76 }} b={{ x: 100, y: 120 }} />
          <Limb a={{ x: 117, y: 76 }} b={{ x: 120, y: 120 }} />
          <line x1={98} y1={46} x2={122} y2={46} stroke="#1E293B" strokeWidth={6} strokeLinecap="round" />
          <Limb a={hip} b={{ x: 110, y: 46 }} width={10} />
          <Head p={head} />
          <Limb a={shoulderL} b={elbowL} accent />
          <Limb a={elbowL} b={handL} accent />
          <Limb a={shoulderR} b={elbowR} accent />
          <Limb a={elbowR} b={handR} accent />
          <DumbbellGraphic p={handL} />
          <DumbbellGraphic p={handR} />
        </g>
      );
    }

    case 'triceps_extension': {
      const ankle = { x: 110, y: 120 };
      const hip = { x: 110, y: 74 };
      const shoulder = { x: 110, y: 43 };
      const head = { x: 114, y: 29 };
      const elbow = { x: 108, y: 20 };
      const hand = lerpPt({ x: 93, y: 36 }, { x: 108, y: 6 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={hip} b={ankle} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={elbow} />
          <Limb a={elbow} b={hand} accent />
          <DumbbellGraphic p={hand} angle={t * 90} />
          <Joint p={elbow} accent />
        </g>
      );
    }

    case 'biceps_curl': {
      const ankle = { x: 108, y: 120 };
      const hip = { x: 108, y: 72 };
      const shoulder = { x: 108, y: 38 };
      const head = { x: 111, y: 24 };
      const elbow = { x: 109, y: 62 };
      const hand = lerpPt({ x: 113, y: 85 }, { x: 124, y: 44 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={hip} b={ankle} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={elbow} />
          <Limb a={elbow} b={hand} accent />
          <DumbbellGraphic p={hand} />
          <Joint p={elbow} accent />
        </g>
      );
    }

    case 'superman': {
      const hip = { x: 106, y: 114 };
      const shoulder = lerpPt({ x: 146, y: 114 }, { x: 148, y: 97 }, t);
      const head = lerpPt({ x: 162, y: 110 }, { x: 164, y: 89 }, t);
      const hand = lerpPt({ x: 184, y: 115 }, { x: 185, y: 84 }, t);
      const knee = lerpPt({ x: 74, y: 115 }, { x: 72, y: 105 }, t);
      const foot = lerpPt({ x: 42, y: 116 }, { x: 40, y: 92 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={hip} b={knee} accent />
          <Limb a={knee} b={foot} accent />
          <Limb a={hip} b={shoulder} width={7} accent />
          <Limb a={shoulder} b={hand} accent />
          <Head p={head} />
          <Joint p={hip} accent />
        </g>
      );
    }

    case 'dead_bug': {
      // Smoothly alternates left/right side over 2 phases
      const phaseA = smoothstep(Math.sin(rawCycle * Math.PI * 2) > 0 ? Math.sin(rawCycle * Math.PI * 2) : 0);
      const phaseB = smoothstep(Math.sin(rawCycle * Math.PI * 2) < 0 ? -Math.sin(rawCycle * Math.PI * 2) : 0);
      const head = { x: 52, y: 109 };
      const shoulder = { x: 70, y: 115 };
      const hip = { x: 122, y: 116 };
      const hand1 = lerpPt({ x: 70, y: 82 }, { x: 38, y: 108 }, phaseA);
      const hand2 = lerpPt({ x: 75, y: 82 }, { x: 42, y: 108 }, phaseB);
      const knee1 = lerpPt({ x: 124, y: 87 }, { x: 152, y: 107 }, phaseA);
      const foot1 = lerpPt({ x: 148, y: 87 }, { x: 182, y: 110 }, phaseA);
      const knee2 = lerpPt({ x: 120, y: 87 }, { x: 148, y: 107 }, phaseB);
      const foot2 = lerpPt({ x: 144, y: 87 }, { x: 178, y: 110 }, phaseB);
      return (
        <g>
          <FloorMat />
          <Limb a={shoulder} b={hand2} back />
          <Limb a={hip} b={knee2} back />
          <Limb a={knee2} b={foot2} back />
          <Limb a={shoulder} b={hip} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={hand1} accent />
          <Limb a={hip} b={knee1} accent />
          <Limb a={knee1} b={foot1} accent />
          <Joint p={hip} accent />
        </g>
      );
    }

    case 'chair_sit_stand': {
      const ankle = { x: 122, y: 120 };
      const knee = lerpPt({ x: 120, y: 92 }, { x: 124, y: 90 }, t);
      const hip = lerpPt({ x: 114, y: 66 }, { x: 92, y: 86 }, t);
      const shoulder = lerpPt({ x: 115, y: 34 }, { x: 97, y: 54 }, t);
      const head = lerpPt({ x: 117, y: 20 }, { x: 100, y: 40 }, t);
      const hand = lerpPt({ x: 128, y: 45 }, { x: 112, y: 63 }, t);
      return (
        <g>
          <FloorMat />
          <ChairProp x={68} seatY={90} width={34} />
          <Limb a={hip} b={knee} accent />
          <Limb a={knee} b={ankle} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={hand} />
          <DumbbellGraphic p={hand} angle={90} />
          <Joint p={hip} accent />
        </g>
      );
    }

    case 'floor_press': {
      const head = { x: 52, y: 109 };
      const shoulder = { x: 74, y: 115 };
      const hip = { x: 122, y: 116 };
      const knee = { x: 148, y: 88 };
      const ankle = { x: 168, y: 118 };
      const elbow = lerpPt({ x: 74, y: 115 }, { x: 74, y: 95 }, t);
      const hand = lerpPt({ x: 74, y: 92 }, { x: 74, y: 72 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={shoulder} b={hip} width={7} />
          <Limb a={hip} b={knee} />
          <Limb a={knee} b={ankle} />
          <Head p={head} />
          <Limb a={shoulder} b={elbow} accent />
          <Limb a={elbow} b={hand} accent />
          <DumbbellGraphic p={hand} />
          <Joint p={elbow} accent />
        </g>
      );
    }

    case 'step_up': {
      const fAnkle = { x: 128, y: 98 };
      const bAnkle = lerpPt({ x: 90, y: 120 }, { x: 118, y: 98 }, t);
      const fKnee = lerpPt({ x: 126, y: 74 }, { x: 126, y: 70 }, t);
      const bKnee = lerpPt({ x: 94, y: 95 }, { x: 120, y: 70 }, t);
      const hip = lerpPt({ x: 102, y: 72 }, { x: 122, y: 46 }, t);
      const shoulder = lerpPt({ x: 108, y: 42 }, { x: 123, y: 20 }, t);
      const head = lerpPt({ x: 112, y: 29 }, { x: 125, y: 9 }, t);
      return (
        <g>
          <FloorMat />
          <StepBoxProp x={112} topY={98} width={48} />
          <Limb a={hip} b={bKnee} back />
          <Limb a={bKnee} b={bAnkle} back />
          <Limb a={hip} b={fKnee} accent />
          <Limb a={fKnee} b={fAnkle} accent />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Joint p={fKnee} accent />
        </g>
      );
    }

    case 'double_arm_row': {
      const ankle = { x: 96, y: 120 };
      const knee = { x: 98, y: 93 };
      const hip = { x: 88, y: 69 };
      const shoulder = { x: 132, y: 55 };
      const head = { x: 147, y: 48 };
      const elbow = lerpPt({ x: 130, y: 79 }, { x: 112, y: 49 }, t);
      const hand = lerpPt({ x: 128, y: 101 }, { x: 116, y: 69 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={hip} b={knee} />
          <Limb a={knee} b={ankle} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={elbow} accent />
          <Limb a={elbow} b={hand} accent />
          <DumbbellGraphic p={hand} />
          <Joint p={elbow} accent />
        </g>
      );
    }

    case 'lateral_raise': {
      const hip = { x: 110, y: 76 };
      const shoulderL = { x: 98, y: 46 };
      const shoulderR = { x: 122, y: 46 };
      const head = { x: 110, y: 31 };
      const handL = lerpPt({ x: 91, y: 82 }, { x: 60, y: 46 }, t);
      const handR = lerpPt({ x: 129, y: 82 }, { x: 160, y: 46 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={{ x: 103, y: 76 }} b={{ x: 100, y: 120 }} />
          <Limb a={{ x: 117, y: 76 }} b={{ x: 120, y: 120 }} />
          <line x1={98} y1={46} x2={122} y2={46} stroke="#1E293B" strokeWidth={6} strokeLinecap="round" />
          <Limb a={hip} b={{ x: 110, y: 46 }} width={10} />
          <Head p={head} />
          <Limb a={shoulderL} b={handL} accent />
          <Limb a={shoulderR} b={handR} accent />
          <DumbbellGraphic p={handL} angle={t * 90} />
          <DumbbellGraphic p={handR} angle={-t * 90} />
        </g>
      );
    }

    case 'bird_dog': {
      const shoulder = { x: 132, y: 82 };
      const hip = { x: 88, y: 84 };
      const head = { x: 150, y: 78 };
      const supportHand = { x: 132, y: 118 };
      const supportKnee = { x: 88, y: 118 };
      const reachHand = lerpPt({ x: 136, y: 118 }, { x: 174, y: 76 }, t);
      const extendKnee = lerpPt({ x: 84, y: 118 }, { x: 60, y: 84 }, t);
      const extendFoot = lerpPt({ x: 66, y: 118 }, { x: 34, y: 82 }, t);
      return (
        <g>
          <FloorMat />
          <Limb a={shoulder} b={supportHand} back />
          <Limb a={hip} b={supportKnee} back />
          <Limb a={supportKnee} b={{ x: 70, y: 118 }} back width={4.5} />
          <Limb a={hip} b={shoulder} width={7} />
          <Head p={head} />
          <Limb a={shoulder} b={reachHand} accent />
          <Limb a={hip} b={extendKnee} accent />
          <Limb a={extendKnee} b={extendFoot} accent />
          <Joint p={hip} accent />
        </g>
      );
    }

    case 'side_plank': {
      const breath = Math.sin(rawCycle * Math.PI * 2) * 1.8;
      const elbow = { x: 150, y: 116 };
      const shoulder = { x: 148, y: 86 + breath * 0.5 };
      const head = { x: 165, y: 80 + breath * 0.4 };
      const hip = { x: 106, y: 94 + breath };
      const ankle = { x: 56, y: 116 };
      const topHand = { x: 146, y: 54 + breath };
      return (
        <g>
          <FloorMat />
          <line
            x1={56}
            y1={108}
            x2={164}
            y2={76}
            stroke="#0F766E"
            strokeWidth={1.2}
            strokeDasharray="4 4"
            opacity={0.45}
          />
          <Limb a={elbow} b={{ x: 164, y: 116 }} width={5} />
          <Limb a={shoulder} b={elbow} />
          <Limb a={ankle} b={hip} />
          <Limb a={hip} b={shoulder} width={7} accent />
          <Limb a={shoulder} b={topHand} accent width={4.5} />
          <Head p={head} />
          <Joint p={hip} accent />
        </g>
      );
    }
  }
}

interface ExerciseAnimationProps {
  id: ExerciseAnimationId;
  isometric?: boolean;
  paused?: boolean;
  large?: boolean;
}

export function ExerciseAnimation({
  id,
  isometric = false,
  paused = false,
  large = false,
}: ExerciseAnimationProps) {
  const cycle = useAnimationCycle(paused, isometric ? 3200 : 4000);
  const { progress, cue } = tempoCurve(cycle);
  const displayCue = isometric ? 'İzometrik Tutuş · Nefes' : cue;

  return (
    <div
      className={`relative bg-slate-50 border border-slate-200 rounded-lg overflow-hidden select-none ${
        large ? 'h-56 sm:h-64' : 'h-36'
      }`}
    >
      <svg
        viewBox="0 0 220 132"
        className="w-full h-full"
        role="img"
        aria-label={`${id} egzersiz animasyonu`}
      >
        {/* Subtle clinical grid */}
        <g stroke="#E2E8F0" strokeWidth={0.6} opacity={0.7}>
          <line x1={0} y1={33} x2={220} y2={33} />
          <line x1={0} y1={66} x2={220} y2={66} />
          <line x1={0} y1={99} x2={220} y2={99} />
          <line x1={55} y1={0} x2={55} y2={132} />
          <line x1={110} y1={0} x2={110} y2={132} />
          <line x1={165} y1={0} x2={165} y2={132} />
        </g>

        {renderExercisePose(id, progress, cycle)}

        {/* Crisp SVG tempo progress bar (no inline styles) */}
        {!isometric && (
          <g>
            <rect x={162} y={125} width={48} height={3} rx={1.5} fill="#E2E8F0" />
            <rect
              x={162}
              y={125}
              width={Math.max(2, Math.round(progress * 48))}
              height={3}
              rx={1.5}
              fill="#0F766E"
            />
          </g>
        )}
      </svg>

      {/* Subtle tempo cue at bottom-left */}
      <div className="absolute bottom-2 left-2.5 pointer-events-none">
        <span className="text-[11px] font-medium text-slate-600 bg-white/90 px-1.5 py-0.5 rounded">
          {paused ? 'Duraklatıldı' : displayCue}
        </span>
      </div>
    </div>
  );
}
