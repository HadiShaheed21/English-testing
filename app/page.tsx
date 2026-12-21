"use client";
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Repeat2,
  X,
} from "lucide-react";
import { opening } from "@/lib/questions";
import type { Goal, Turn, Evaluation } from "@/lib/types";
import { level, totalScore } from "@/lib/metrics";
const goals: Goal[] = [
  "General assessment",
  "Everyday English",
  "Job interviews",
  "Workplace communication",
  "Academic communication",
  "Business communication",
];
export default function Home() {
  const [screen, setScreen] = useState<"welcome" | "chat" | "report">(
      "welcome",
    ),
    [goal, setGoal] = useState<Goal>("General assessment"),
    [auto, setAuto] = useState(false),
    [paused, setPaused] = useState(false),
    [mute, setMute] = useState(false),
    [slow, setSlow] = useState(false),
    [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]),
    [voice, setVoice] = useState(""),
    [q, setQ] = useState(opening),
    [turns, setTurns] = useState<Turn[]>([]),
    [text, setText] = useState(""),
    [status, setStatus] = useState("Ready to speak"),
    [recording, setRecording] = useState(false),
    [speaking, setSpeaking] = useState(false),
    [report, setReport] = useState<Evaluation | null>(null),
    [error, setError] = useState("");
  const rec = useRef<MediaRecorder | null>(null),
    chunks = useRef<Blob[]>([]),
    stream = useRef<MediaStream | null>(null),
    start = useRef(0),
    busy = useRef(false),
    acceptRef = useRef<(answer: string, duration: number) => Promise<void>>(
      async () => {},
    ),
    turnsRef = useRef<Turn[]>([]),
    qRef = useRef(opening),
    autoRef = useRef(false),
    pausedRef = useRef(false),
    recordingId = useRef(0),
    evaluating = useRef(false);
  useEffect(() => {
    const load = () =>
      setVoices(
        speechSynthesis
          .getVoices()
          .filter((v) => /^en/i.test(v.lang))
          .sort(
            (a, b) =>
              (b.lang.includes("IN") ? 1 : 0) - (a.lang.includes("IN") ? 1 : 0),
          ),
      );
    load();
    speechSynthesis.onvoiceschanged = load;
    const hide = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      speechSynthesis.cancel();
      stream.current?.getTracks().forEach((t) => t.stop());
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV === "development")
      console.info("[english-house:client]", {
        questionNumber: turns.length + 1,
        acceptedAnswers: turns.length,
        recording,
        playback: speaking,
        submissionLocked: busy.current,
        screen,
        status,
        reportReady: !!report,
      });
  }, [turns.length, recording, speaking, screen, status, report]);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);
  useEffect(() => {
    qRef.current = q;
  }, [q]);
  useEffect(() => {
    autoRef.current = auto;
  }, [auto]);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  function speak(value = q, after?: () => void) {
    if (mute) {
      after?.();
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(value);
    u.rate = slow ? 0.78 : 0.92;
    u.voice = voices.find((v) => v.name === voice) || voices[0] || null;
    u.onstart = () => {
      setSpeaking(true);
      setStatus("Ajay Sir is speaking");
    };
    u.onend = () => {
      setSpeaking(false);
      setStatus("Ready to speak");
      after?.();
    };
    u.onerror = () => {
      setSpeaking(false);
      after?.();
    };
    speechSynthesis.speak(u);
  }
  async function record() {
    if (recording || speaking || pausedRef.current) return;
    try {
      const id = ++recordingId.current,
        s = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== recordingId.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      const r = new MediaRecorder(s);
      rec.current = r;
      chunks.current = [];
      start.current = Date.now();
      r.ondataavailable = (e) => chunks.current.push(e.data);
      r.onstop = async () => {
        s.getTracks().forEach((t) => t.stop());
        if (id !== recordingId.current) return;
        setRecording(false);
        if (!chunks.current.length) return;
        setStatus("Transcribing…");
        const fd = new FormData();
        fd.append(
          "audio",
          new Blob(chunks.current, { type: r.mimeType }),
          "answer.webm",
        );
        try {
          const res = await fetch("/api/transcribe", {
              method: "POST",
              body: fd,
            }),
            d = await res.json();
          if (!res.ok) throw Error(d.error);
          setText(d.transcript);
          setStatus(
            autoRef.current ? "Sending your answer…" : "Review your answer",
          );
          if (autoRef.current && !pausedRef.current)
            await acceptRef.current(
              d.transcript,
              Math.max(1, (Date.now() - start.current) / 1000),
            );
        } catch (e) {
          setError(
            e instanceof Error ? e.message : "Could not transcribe recording",
          );
          setStatus("Ready to speak");
        }
      };
      r.start();
      setRecording(true);
      setStatus("Listening…");
      setTimeout(() => r.state === "recording" && r.stop(), 45000);
    } catch {
      setError("Microphone permission is needed to continue.");
      setAuto(false);
    }
  }
  async function accept(answer = text, duration = 1) {
    if (!answer.trim() || busy.current) return;
    busy.current = true;
    const next = [
      ...turnsRef.current,
      { question: qRef.current, answer, duration },
    ];
    turnsRef.current = next;
    setTurns(next);
    setText("");
    try {
      if (next.length >= 8) {
        await evaluate(next);
        return;
      }
      setStatus("Ajay Sir is thinking…");
      const res = await fetch("/api/conversation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            history: next.map((t) => ({
              question: t.question,
              answer: t.answer,
            })),
            round: next.length,
            goal,
          }),
        }),
        d = await res.json();
      if (!res.ok) throw Error(d.error);
      qRef.current = d.question;
      setQ(d.question);
      setStatus("Ready to speak");
      if (autoRef.current && !pausedRef.current) speak(d.question, record);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not continue");
      setStatus("Ready to speak");
    } finally {
      busy.current = false;
    }
  }
  acceptRef.current = accept;
  async function evaluate(all: Turn[]) {
    if (evaluating.current) return;
    evaluating.current = true;
    setStatus("Preparing your report…");
    try {
      const res = await fetch("/api/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ turns: all }),
        }),
        d = await res.json();
      if (!res.ok) throw Error(d.error);
      setReport(d.evaluation);
      setScreen("report");
    } catch (e) {
      setError("We couldn't generate your report. Your answers are saved for this session.");
      setStatus("Report needs a retry");
    } finally {
      evaluating.current = false;
    }
  }
  function pause() {
    rec.current?.state === "recording" && rec.current.stop();
    speechSynthesis.cancel();
    setPaused(true);
    setStatus("Conversation paused");
  }
  function finishAssessment() {
    const words = turnsRef.current.reduce((total, turn) => total + (turn.answer.match(/[A-Za-z]+/g)?.length || 0), 0);
    if (turnsRef.current.length >= 4 && words >= 60) evaluate(turnsRef.current);
    else setError("We need a little more conversation to assess your English accurately.");
  }
  function begin() {
    setScreen("chat");
    setTimeout(() => speak(opening, auto ? record : undefined), 100);
  }
  if (screen === "welcome")
    return (
      <main className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-xl rounded-3xl bg-white p-7 shadow-xl">
          <b className="text-blue-600">English House AI</b>
          <h1 className="mt-4 text-3xl font-bold">
            Discover Your English Communication Skills
          </h1>
          <p className="mt-3 text-slate-600">Have a natural conversation with Ajay Sir and receive your personalised English assessment.</p>
          <p className="mt-1 text-sm font-medium text-blue-600">Speak Better. Grow Confidently.</p>
          <select
            className="mt-6 w-full rounded-xl border p-3"
            value={goal}
            onChange={(e) => setGoal(e.target.value as Goal)}
          >
            {goals.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <label className="mt-4 flex gap-3 rounded-xl bg-blue-50 p-4">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
            />
            <span>
              <b>Hands-free conversation</b>
              <br />
              <small>
                After you start, Ajay Sir will listen automatically. You can
                pause anytime.
              </small>
            </span>
          </label>
          <button
            aria-label={recording ? "Stop recording" : "Start recording"}
            onClick={begin}
            className="mt-5 w-full rounded-xl bg-blue-600 p-4 font-bold text-white"
          >
            Start Speaking
            <span className="sr-only">Start Conversation</span>
          </button>
        </div>
      </main>
    );
  if (screen === "report" && report)
    return (
      <main className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-2xl rounded-3xl bg-white p-7">
          <h1 className="text-3xl font-bold">
            English House Communication Assessment: {totalScore(report.scores)}/100
            <span className="sr-only">Your report: {totalScore(report.scores)}/100</span>
          </h1>
          <p className="mt-2">{level(totalScore(report.scores))}</p>
          <section className="mt-6">
            <h2 className="font-bold">Skill scores</h2>
            {Object.entries(report.scores).map(([name, score]) => <p key={name} className="text-sm capitalize">{name}: {score}</p>)}
          </section>
          <section className="mt-6"><h2 className="font-bold">Learn from your answers</h2>{report.errorPatterns.map((item, index) => <p key={index} className="mt-2 text-sm">{item.original} → {item.corrected}</p>)}</section>
          <section className="mt-6"><h2 className="font-bold">Your 7-day practice plan</h2>{report.sevenDayPlan.map((item) => <p key={item.day} className="mt-2 text-sm">Day {item.day}: {item.topic} — {item.activity}</p>)}</section>
          <button
            onClick={() => window.print()}
            className="mt-5 rounded-xl border p-3"
          >
            Print PDF
          </button>
          <button
            onClick={() => {
              setTurns([]);
              setQ(opening);
              setScreen("welcome");
            }}
            className="ml-3 rounded-xl bg-blue-600 p-3 text-white"
          >
            Restart
          </button>
        </div>
      </main>
    );
  return (
    <main className="min-h-screen bg-blue-50 p-5">
      <div className="mx-auto flex min-h-[90vh] max-w-2xl flex-col rounded-3xl bg-white p-6 shadow">
        <header className="flex justify-between">
          <b className="text-blue-600">English House · AJAY SIR</b>
          <span>{turns.length + 1}/8</span>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div
            className={
              "grid h-28 w-28 place-items-center rounded-full bg-blue-100 text-5xl " +
              (speaking ? "animate-pulse" : "")
            }
          >
            👨🏽‍🏫
          </div>
          <p className="mt-4 text-sm text-blue-600">{status}</p>
          <h1 className="mt-3 text-2xl font-bold">{q}</h1>
          {text && (
            <div className="mt-5 w-full rounded-xl bg-slate-50 p-4 text-left">
              {text}
              <div className="mt-3">
                <button
                  onClick={() => accept()}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-white"
                >
                  Use answer
                </button>
                <button
                  onClick={() => setText("")}
                  className="ml-2 rounded-lg border px-3 py-2"
                >
                  Retry
                </button>
              </div>
            </div>
          )}
          {error && <div className="mt-3 text-sm text-red-600"><p>{error}</p>{turns.length >= 4 && <button onClick={() => evaluate(turnsRef.current)} className="mt-2 rounded border p-2">Retry Report</button>}</div>}
        </div>
        <div className="text-center">
          <div
            className={
              "mx-auto mb-3 h-8 w-32 rounded-full " +
              (recording ? "animate-pulse bg-red-300" : "bg-blue-100")
            }
          />
          <button
            aria-label={recording ? "Stop recording" : "Start recording"}
            disabled={speaking || !!text || paused}
            onClick={() => (recording ? rec.current?.stop() : record())}
            className="grid h-20 w-20 place-items-center rounded-full bg-blue-600 text-white mx-auto"
          >
            {recording ? <Square /> : <Mic />}
          </button>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button aria-label="Replay question" onClick={() => speak()} className="rounded-lg border p-2">
              <Repeat2 size={17} /> Repeat
            </button>
            <button
              aria-label={mute ? "Unmute audio" : "Mute audio"}
              onClick={() => setMute(!mute)}
              className="rounded-lg border p-2"
            >
              {mute ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <select
              aria-label="Teacher voice"
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="rounded-lg border p-2"
            >
              <option value="">Default voice</option>
              {voices.map((v) => (
                <option key={v.name}>{v.name}</option>
              ))}
            </select>
            <button
              aria-label={slow ? "Use normal speaking speed" : "Use slow speaking speed"}
              onClick={() => setSlow(!slow)}
              className="rounded-lg border p-2"
            >
              {slow ? "Slow" : "Normal"}
            </button>
            {paused ? (
              <button
                aria-label="Resume conversation"
                onClick={() => {
                  setPaused(false);
                  auto && record();
                }}
                className="rounded-lg bg-blue-600 p-2 text-white"
              >
                <Play size={17} />
              </button>
            ) : (
              <button aria-label="Pause conversation" onClick={pause} className="rounded-lg border p-2">
                <Pause size={17} />
              </button>
            )}
            <button
              aria-label="End assessment"
              onClick={() => {
                pause();
                finishAssessment();
              }}
              className="rounded-lg border border-red-200 p-2 text-red-700"
            >
              <X size={17} />
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {auto ? "Hands-free mode" : "Manual mode"} · Tap microphone to
            finish early
          </p>
        </div>
      </div>
    </main>
  );
}
