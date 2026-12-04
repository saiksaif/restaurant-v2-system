import { useRef, useState } from "react";
import { IconClock, IconMoon, IconSun } from "@tabler/icons-react";

const MINUTES_PER_DAY = 24 * 60;
const STEP_MINUTES = 15;
const TICK_COUNT = MINUTES_PER_DAY / STEP_MINUTES;
const CENTER = 120;
const RADIUS = 82;

function normalizeTime(value, fallback = "00:00") {
  const match = String(value || fallback).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return fallback;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function minutesFromTime(value) {
  const [hour, minute] = normalizeTime(value).split(":").map(Number);
  return hour * 60 + minute;
}

function timeFromMinutes(minutes) {
  const normalized = ((Math.round(minutes / STEP_MINUTES) * STEP_MINUTES) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

function formatTime(value) {
  const [hour, minute] = normalizeTime(value).split(":").map(Number);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function polarPoint(minutes, radius = RADIUS) {
  const angle = (minutes / MINUTES_PER_DAY) * Math.PI * 2 - Math.PI / 2;
  return {
    x: CENTER + Math.cos(angle) * radius,
    y: CENTER + Math.sin(angle) * radius,
  };
}

function minutesFromPointer(event, element) {
  const rect = element.getBoundingClientRect();
  const scaleX = 240 / rect.width;
  const scaleY = 240 / rect.height;
  const x = (event.clientX - rect.left) * scaleX - CENTER;
  const y = (event.clientY - rect.top) * scaleY - CENTER;
  const angle = (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
  return (angle / (Math.PI * 2)) * MINUTES_PER_DAY;
}

export function RadialTimePicker({ label, value, onChange, helper }) {
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const selectedMinutes = minutesFromTime(value);
  const selectedPoint = polarPoint(selectedMinutes, RADIUS);

  function updateFromPointer(event) {
    if (!svgRef.current) return;
    onChange(timeFromMinutes(minutesFromPointer(event, svgRef.current)));
  }

  function handlePointerDown(event) {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDragging(true);
    updateFromPointer(event);
  }

  function handlePointerMove(event) {
    if (dragging) updateFromPointer(event);
  }

  function handlePointerUp(event) {
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    setDragging(false);
  }

  return (
    <div className="rounded-box border border-base-300 bg-base-200/45 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-base-content/55">{label}</div>
          <div className="mt-1 text-2xl font-semibold tracking-tight">{formatTime(value)}</div>
        </div>
        <IconClock className="text-primary" size={22} stroke={1.7} />
      </div>
      <div className="mx-auto max-w-[280px]">
        <svg
          ref={svgRef}
          className={`h-auto w-full touch-none select-none ${dragging ? "cursor-grabbing" : "cursor-pointer"}`}
          viewBox="0 0 240 240"
          role="slider"
          aria-label={`${label}: ${formatTime(value)}`}
          aria-valuemin="0"
          aria-valuemax="1439"
          aria-valuenow={selectedMinutes}
          tabIndex={0}
          onKeyDown={(event) => {
            const delta = event.key === "ArrowRight" || event.key === "ArrowUp" ? STEP_MINUTES : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -STEP_MINUTES : 0;
            if (!delta) return;
            event.preventDefault();
            onChange(timeFromMinutes(selectedMinutes + delta));
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <circle cx={CENTER} cy={CENTER} r="108" className="fill-base-100 stroke-base-300" strokeWidth="1" />
          <circle cx={CENTER} cy={CENTER} r="86" className="fill-base-200 stroke-base-300" strokeWidth="1" />
          {Array.from({ length: TICK_COUNT }, (_, index) => {
            const point = polarPoint(index * STEP_MINUTES, 93);
            const inner = polarPoint(index * STEP_MINUTES, index % 4 === 0 ? 86 : 89);
            return <line key={index} x1={inner.x} y1={inner.y} x2={point.x} y2={point.y} className={index % 4 === 0 ? "stroke-base-content/45" : "stroke-base-content/20"} strokeWidth={index % 4 === 0 ? 2 : 1} />;
          })}
          {[0, 180, 360, 540, 720, 900, 1080, 1260].map((minutes) => {
            const point = polarPoint(minutes, 68);
            const text = formatTime(timeFromMinutes(minutes)).replace(":00", "");
            return <text key={minutes} x={point.x} y={point.y} className="fill-base-content/70 text-[10px] font-semibold" textAnchor="middle" dominantBaseline="middle">{text}</text>;
          })}
          <path d={`M ${CENTER} ${CENTER} L ${selectedPoint.x} ${selectedPoint.y}`} className="stroke-primary" strokeWidth="3" strokeLinecap="round" />
          <circle cx={CENTER} cy={CENTER} r="7" className="fill-primary" />
          <circle cx={selectedPoint.x} cy={selectedPoint.y} r="9" className="fill-primary stroke-base-100" strokeWidth="3" />
          {selectedMinutes < 720 ? <IconMoon x={CENTER - 10} y={CENTER + 17} size={20} className="text-info" stroke={1.8} /> : <IconSun x={CENTER - 10} y={CENTER + 17} size={20} className="text-warning" stroke={1.8} />}
        </svg>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-base-content/55">Drag, tap, or use the keyboard arrows.</span>
        <input className="input input-bordered input-xs w-[108px]" type="time" step={STEP_MINUTES * 60} value={normalizeTime(value)} onChange={(event) => onChange(timeFromMinutes(minutesFromTime(event.target.value)))} aria-label={`${label} keyboard time`} />
      </div>
      {helper ? <div className="mt-2 text-xs leading-5 text-base-content/55">{helper}</div> : null}
    </div>
  );
}
