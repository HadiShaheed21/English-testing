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
} from "lucide-react";
import { EnglishHouseLogo } from "@/components/english-house-logo";
import AjaySirAvatar, { type AvatarState } from "@/components/AjaySirAvatar";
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
const scoreNames = {
  grammar: "Grammar accuracy",
  vocabulary: "Vocabulary development",
  sentenceFormation: "Sentence formation",
  fluency: "Conversational fluency",
  clarity: "Clarity of expression",
  comprehension: "Question comprehension",
  interaction: "Practical communication",
} as const;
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
    [greeting, setGreeting] = useState(false),
    [previewSpeaking, setPreviewSpeaking] = useState(false),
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
    screenRef = useRef<"welcome" | "chat" | "report">("welcome"),
    recordingId = useRef(0),
    speechSequence = useRef(0),
    evaluating = useRef(false);
  const avatarState: AvatarState = paused
    ? "paused"
    : recording
      ? "listening"
      : speaking
        ? greeting
          ? "greeting"
          : "speaking"
        : status.includes("thinking") ||
            status.includes("Transcribing") ||
            status.includes("Sending") ||
            status.includes("report")
          ? "thinking"
          : error
            ? "encouraging"
            : "idle";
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
      if (document.hidden) {
        if (screenRef.current === "chat") pause();
        else {
          speechSequence.current++;
          speechSynthesis.cancel();
          setPreviewSpeaking(false);
        }
      }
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
    screenRef.current = screen;
  }, [screen]);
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
    const sequence = ++speechSequence.current;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(value);
    u.rate = slow ? 0.78 : 0.92;
    u.voice = voices.find((v) => v.name === voice) || voices[0] || null;
    u.onstart = () => {
      if (sequence !== speechSequence.current) return;
      setSpeaking(true);
      setGreeting(value === opening);
      setStatus("Ajay Sir is speaking");
    };
    u.onend = () => {
      if (sequence !== speechSequence.current) return;
      setSpeaking(false);
      setGreeting(false);
      setStatus("Ready to speak");
      after?.();
    };
    u.onerror = () => {
      if (sequence !== speechSequence.current) return;
      setSpeaking(false);
      setGreeting(false);
      setStatus("Ready to speak");
      after?.();
    };
    speechSynthesis.speak(u);
  }
  function previewAjay() {
    const sequence = ++speechSequence.current;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      "Hi! I'm Ajay Sir from English House. Don't worry about making mistakes. Let's have a friendly conversation and discover how we can improve your English together.",
    );
    utterance.rate = slow ? 0.78 : 0.92;
    utterance.voice = voices.find((v) => v.name === voice) || voices[0] || null;
    utterance.onstart = () => {
      if (sequence === speechSequence.current) setPreviewSpeaking(true);
    };
    const done = () => {
      if (sequence === speechSequence.current) setPreviewSpeaking(false);
    };
    utterance.onend = done;
    utterance.onerror = done;
    speechSynthesis.speak(utterance);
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
      setError(
        "We couldn't generate your report. Your answers are saved for this session.",
      );
      setStatus("Report needs a retry");
    } finally {
      evaluating.current = false;
    }
  }
  function pause() {
    pausedRef.current = true;
    recordingId.current++;
    rec.current?.state === "recording" && rec.current.stop();
    setRecording(false);
    speechSequence.current++;
    speechSynthesis.cancel();
    setSpeaking(false);
    setGreeting(false);
    setPaused(true);
    setStatus("Conversation paused");
  }
  function finishAssessment() {
    const words = turnsRef.current.reduce(
      (total, turn) => total + (turn.answer.match(/[A-Za-z]+/g)?.length || 0),
      0,
    );
    if (turnsRef.current.length >= 4 && words >= 60) {
      pausedRef.current = false;
      setPaused(false);
      evaluate(turnsRef.current);
    } else
      setError(
        "We need a little more conversation to assess your English accurately.",
      );
  }
  function begin() {
    speechSequence.current++;
    speechSynthesis.cancel();
    setPreviewSpeaking(false);
    setScreen("chat");
    setTimeout(() => speak(opening, auto ? record : undefined), 100);
  }
  if (screen === "welcome")
    return (
      <main className="min-h-screen overflow-x-hidden bg-[#F8FAFC] text-[#111]">
        <nav className="sticky top-0 z-10 border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between">
            <EnglishHouseLogo priority />
            <div className="hidden gap-7 text-sm font-medium md:flex">
              <a href="#home">Home</a>
              <a href="#how">How It Works</a>
              <a href="#about">About Us</a>
              <a href="#faq">FAQ</a>
            </div>
            <button
              onClick={begin}
              className="rounded-full bg-[#F45B87] px-5 py-2.5 text-sm font-bold text-white"
            >
              Take Free Test
            </button>
          </div>
        </nav>
        <section
          id="home"
          className="relative mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:items-center md:py-24"
        >
          <div>
            <p className="inline-block rounded-full bg-pink-50 px-4 py-2 text-sm font-semibold text-[#E93679]">
              AI-Powered English Assessment
            </p>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
              Discover How Well
              <br />
              You{" "}
              <span className="bg-gradient-to-r from-[#F45B87] to-[#258DCE] bg-clip-text text-transparent">
                Speak English.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              Have a friendly conversation with Ajay Sir and discover your
              English communication strengths.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={begin}
                className="rounded-full bg-[#F45B87] px-7 py-4 font-bold text-white shadow-lg shadow-pink-200"
              >
                Start Free Assessment
              </button>
              <a
                href="#how"
                className="rounded-full border border-slate-200 bg-white px-7 py-4 font-bold"
              >
                How It Works
              </a>
            </div>
            <div className="mt-9 flex flex-wrap gap-5 text-sm font-semibold text-slate-600">
              <span>5–7 Minutes</span>
              <span>Free Assessment</span>
              <span>Instant Report</span>
              <span>No Registration</span>
            </div>
          </div>
          <div className="mx-auto w-full max-w-md">
            <AjaySirAvatar
              state={previewSpeaking ? "greeting" : "idle"}
              priority
            />
            <button
              type="button"
              onClick={previewAjay}
              disabled={previewSpeaking}
              className="mt-4 w-full rounded-full border border-[#f45b87] bg-white px-5 py-3 text-sm font-bold text-[#e93679] transition hover:bg-pink-50 disabled:opacity-60"
            >
              {previewSpeaking ? "Ajay Sir is speaking..." : "Meet Ajay Sir"}
            </button>
          </div>
        </section>
        <section id="how" className="bg-white px-5 py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-center text-3xl font-extrabold">
              Your English assessment in 3 simple steps.
            </h2>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                [
                  "01",
                  "Start a Conversation",
                  "Speak naturally with Ajay Sir about your everyday life, interests and experiences.",
                  "#FDE7EF",
                ],
                [
                  "02",
                  "Discover Your Skills",
                  "Understand your grammar, vocabulary, clarity and communication through personalised feedback.",
                  "#E5F5FD",
                ],
                [
                  "03",
                  "Get Your Improvement Plan",
                  "Receive your communication score and a seven-day practice plan designed around your needs.",
                  "#E4F5EF",
                ],
              ].map(([n, t, d, c]) => (
                <article
                  key={n}
                  className="rounded-3xl p-7"
                  style={{ background: c }}
                >
                  <b className="text-[#E93679]">STEP {n}</b>
                  <h3 className="mt-5 text-xl font-bold">{t}</h3>
                  <p className="mt-3 leading-7 text-slate-600">{d}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section
          id="about"
          className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-2"
        >
          <div>
            <p className="font-semibold text-[#258DCE]">
              ENGLISH HOUSE · CALICUT, KERALA
            </p>
            <h2 className="mt-3 text-3xl font-extrabold">
              Helping Kerala Speak English with Confidence.
            </h2>
            <p className="mt-5 leading-8 text-slate-600">
              Based in Calicut, Kerala, English House helps learners develop
              their English communication skills through personalised mentoring,
              interactive live classes and practical learning experiences.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              "200+ Dedicated Trainers",
              "Personalised WhatsApp Mentoring",
              "Online & Offline Classes",
              "Spoken English & IELTS Training",
            ].map((x) => (
              <div
                key={x}
                className="rounded-2xl bg-white p-5 font-bold shadow-sm"
              >
                {x}
              </div>
            ))}
          </div>
        </section>
        <section className="bg-[#258DCE] px-5 py-16 text-white">
          <div className="mx-auto max-w-xl rounded-3xl bg-white p-7 text-[#111] shadow-xl">
            <EnglishHouseLogo className="w-[120px] sm:w-[150px]" />
            <h2 className="text-3xl font-extrabold">
              Let&apos;s get ready to speak!
            </h2>
            <p className="mt-3 text-slate-600">
              Find a quiet place, allow microphone access and speak naturally.
              It&apos;s okay to make mistakes.
            </p>
            <select
              className="mt-6 w-full rounded-xl border p-3"
              value={goal}
              onChange={(e) => setGoal(e.target.value as Goal)}
            >
              {goals.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <label className="mt-4 flex gap-3 rounded-xl bg-pink-50 p-4">
              <input
                type="checkbox"
                checked={auto}
                onChange={(e) => setAuto(e.target.checked)}
              />
              <span>
                <b>Hands-free conversation</b>
                <br />
                <small>
                  Ajay Sir will listen automatically after speaking.
                </small>
              </span>
            </label>
            <p className="mt-4 text-sm text-slate-500">
              Your audio is processed for transcription and not stored.
            </p>
            <button
              onClick={begin}
              className="mt-5 w-full rounded-full bg-[#F45B87] p-4 font-bold text-white"
            >
              Start Conversation<span className="sr-only">Start Speaking</span>
            </button>
          </div>
        </section>
        <section id="faq" className="mx-auto max-w-3xl px-5 py-20">
          <h2 className="text-center text-3xl font-extrabold">
            Frequently asked questions
          </h2>
          {[
            "Is this English assessment free?",
            "How long does the assessment take?",
            "Can beginners take this assessment?",
            "Can I ask for help in Malayalam?",
            "Will I receive a personalised report?",
          ].map((q) => (
            <details key={q} className="mt-4 rounded-xl bg-white p-5 shadow-sm">
              <summary className="cursor-pointer font-bold">{q}</summary>
              <p className="mt-3 text-slate-600">
                Yes. English House AI is designed to be simple, supportive and
                practical for learners at different levels.
              </p>
            </details>
          ))}
        </section>
        <footer className="border-t border-slate-100 bg-white px-5 py-10 text-[#111]">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4">
            <EnglishHouseLogo />
            <span>Calicut, Kerala · Speak Better. Grow Confidently.</span>
            <span>© {new Date().getFullYear()} English House</span>
          </div>
        </footer>
      </main>
    );
  if (screen === "report" && report)
    return (
      <main className="min-h-screen bg-[#f8fafc] px-4 py-8 text-[#111] sm:px-6 lg:py-12">
        <div className="mx-auto max-w-5xl">
          <header className="mb-8 flex items-center justify-between">
            <EnglishHouseLogo />
          </header>
          <article className="overflow-hidden rounded-[2rem] bg-white shadow-[0_15px_50px_rgba(37,141,206,.10)]">
            <section className="relative overflow-hidden bg-gradient-to-br from-[#fff2f6] via-white to-[#eaf8fd] px-6 py-10 sm:px-10">
              <span className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#ffd04a]/35" />
              <p className="relative text-sm font-bold uppercase tracking-[.14em] text-[#e93679]">
                Your personalised assessment
              </p>
              <div className="relative mt-4 flex flex-wrap items-end justify-between gap-6">
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                    Your English Communication Report
                  </h1>
                  <span className="sr-only">
                    Your report: {totalScore(report.scores)}/100
                  </span>
                  <p className="mt-2 max-w-xl leading-7 text-slate-600">
                    {report.summary}
                  </p>
                </div>
                <div className="grid h-28 w-28 place-items-center rounded-full border-8 border-white bg-[#258dce] text-center text-white shadow-lg">
                  <strong className="text-3xl leading-none">
                    {totalScore(report.scores)}
                  </strong>
                  <span className="text-xs font-bold">out of 100</span>
                </div>
              </div>
              <div className="relative mt-6 inline-flex rounded-full bg-white px-4 py-2 text-sm font-bold text-[#258dce] shadow-sm">
                {level(totalScore(report.scores))} · Communication level
              </div>
            </section>
            <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.1fr_.9fr]">
              <section>
                <h2 className="text-xl font-extrabold">Your skill snapshot</h2>
                <p className="mt-1 text-sm text-slate-500">
                  A balanced view of the communication you demonstrated.
                </p>
                <div className="mt-5 space-y-4">
                  {Object.entries(report.scores).map(([name, score]) => {
                    const maximum =
                      name === "grammar"
                        ? 20
                        : [
                              "vocabulary",
                              "sentenceFormation",
                              "fluency",
                              "clarity",
                            ].includes(name)
                          ? 15
                          : 10;
                    return (
                      <div key={name}>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="font-semibold">
                            {scoreNames[name as keyof typeof scoreNames]}
                          </span>
                          <span className="font-bold text-[#258dce]">
                            {score}/{maximum}
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#36c6ed] to-[#258dce]"
                            style={{
                              width: `${Math.min(100, (Number(score) / maximum) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-8 flex flex-wrap items-center gap-5 rounded-2xl bg-[#f2fbf8] p-5">
                  <AjaySirAvatar state="completed" compact />
                  <div className="flex-1">
                    <h2 className="font-extrabold text-[#177a62]">
                      Ajay Sir&apos;s feedback
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-700">
                      {report.teacherFeedback}
                    </p>
                  </div>
                </div>
              </section>
              <aside className="space-y-5">
                <section className="rounded-2xl border border-pink-100 bg-[#fff7f9] p-5">
                  <h2 className="font-extrabold">
                    Focus for your next conversation
                  </h2>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
                    {report.priorityImprovements.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </section>
                <section className="rounded-2xl border border-sky-100 p-5">
                  <h2 className="font-extrabold">Learn from your answers</h2>
                  {report.errorPatterns.length ? (
                    report.errorPatterns.map((item, index) => (
                      <div key={index} className="mt-3 text-sm">
                        <p className="text-slate-500 line-through">
                          {item.original}
                        </p>
                        <p className="font-semibold text-[#177a62]">
                          {item.corrected}
                        </p>
                        <p className="mt-1 text-slate-500">
                          {item.explanation}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">
                      Keep practising with fuller answers to unlock more
                      tailored language feedback.
                    </p>
                  )}
                </section>
              </aside>
            </div>
            <section className="border-t border-slate-100 bg-[#fbfdff] p-6 sm:p-10">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold">
                    Your 7-day practice plan
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Small, practical steps to build lasting confidence.
                  </p>
                </div>
                <span className="rounded-full bg-[#ffd04a]/30 px-3 py-1 text-xs font-bold">
                  Personalised practice
                </span>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {report.sevenDayPlan.map((item) => (
                  <div
                    key={item.day}
                    className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100"
                  >
                    <p className="text-xs font-bold uppercase tracking-wide text-[#e93679]">
                      Day {item.day}: {item.topic}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {item.activity}
                    </p>
                  </div>
                ))}
              </div>
            </section>
            <div className="no-print flex flex-wrap gap-3 border-t border-slate-100 p-6 sm:px-10">
              <button
                onClick={() => window.print()}
                className="rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-bold"
              >
                Print PDF
              </button>
              <button
                onClick={() => {
                  setTurns([]);
                  turnsRef.current = [];
                  setQ(opening);
                  qRef.current = opening;
                  setReport(null);
                  setError("");
                  setScreen("welcome");
                }}
                className="rounded-full bg-[#f45b87] px-5 py-3 text-sm font-bold text-white shadow-md shadow-pink-200"
              >
                Restart
              </button>
            </div>
          </article>
        </div>
      </main>
    );
  return (
    <main className="min-h-screen bg-[#f8fafc] p-3 text-[#111] sm:p-5">
      <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-5xl flex-col overflow-hidden rounded-[2rem] bg-white shadow-[0_15px_50px_rgba(37,141,206,.12)]">
        <header className="no-print border-b border-slate-100 px-5 py-4 sm:px-7">
          <div className="flex items-center justify-between gap-4">
            <EnglishHouseLogo />
            <div className="hidden text-center sm:block">
              <b className="text-sm">
                Question {Math.min(turns.length + 1, 8)} of 8
              </b>
              <div className="mt-2 flex gap-1.5">
                {Array.from({ length: 8 }, (_, index) => (
                  <span
                    key={index}
                    className={`h-1.5 w-6 rounded-full ${index < turns.length ? "bg-[#f45b87]" : index === turns.length ? "bg-[#36c6ed]" : "bg-slate-100"}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              {paused ? (
                <button
                  aria-label="Resume conversation"
                  onClick={() => {
                    pausedRef.current = false;
                    setPaused(false);
                    auto && record();
                  }}
                  className="grid h-10 w-10 place-items-center rounded-full bg-[#258dce] text-white"
                >
                  <Play size={17} />
                </button>
              ) : (
                <button
                  aria-label="Pause conversation"
                  onClick={pause}
                  className="grid h-10 w-10 place-items-center rounded-full border border-slate-200"
                >
                  <Pause size={17} />
                </button>
              )}
              <button
                aria-label="End assessment"
                onClick={() => {
                  pause();
                  finishAssessment();
                }}
                className="rounded-full border border-pink-200 px-3 text-xs font-bold text-[#e93679] sm:px-4"
              >
                Finish Assessment
              </button>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 sm:hidden">
            <span className="mr-1 text-xs font-bold text-slate-500">
              {turns.length + 1} / 8
            </span>
            {Array.from({ length: 8 }, (_, index) => (
              <span
                key={index}
                className={`h-1.5 flex-1 rounded-full ${index < turns.length ? "bg-[#f45b87]" : index === turns.length ? "bg-[#36c6ed]" : "bg-slate-100"}`}
              />
            ))}
          </div>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-7 text-center sm:px-10">
          <AjaySirAvatar state={avatarState} className="max-w-sm" />
          <h1 className="mt-5 max-w-2xl text-xl font-extrabold leading-relaxed sm:text-2xl">
            {q}
          </h1>
          {text && (
            <div className="mt-5 w-full max-w-2xl rounded-2xl border border-sky-100 bg-[#fbfdff] p-4 text-left text-sm">
              <p className="font-semibold text-slate-700">Your answer</p>
              <p className="mt-1 text-slate-600">{text}</p>
              <div className="mt-3">
                <button
                  onClick={() => accept()}
                  className="rounded-full bg-[#258dce] px-4 py-2 font-bold text-white"
                >
                  Use answer
                </button>
                <button
                  onClick={() => setText("")}
                  className="ml-2 rounded-full border border-slate-200 px-4 py-2 font-bold"
                >
                  Retry
                </button>
              </div>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mt-4 max-w-xl rounded-2xl border border-pink-100 bg-[#fff7f9] px-4 py-3 text-sm text-slate-700"
            >
              <p>{error}</p>
              {turns.length >= 4 && (
                <button
                  onClick={() => evaluate(turnsRef.current)}
                  className="mt-2 rounded-full border border-pink-200 px-3 py-1.5 font-bold text-[#e93679]"
                >
                  Retry Report
                </button>
              )}
            </div>
          )}
        </div>
        <div className="no-print border-t border-slate-100 bg-[#fbfdff] px-5 py-4 text-center sm:px-7">
          <div className="wave mx-auto mb-3 flex h-8 items-center justify-center gap-1">
            {Array.from({ length: 12 }, (_, index) => (
              <span
                key={index}
                className={`w-1 rounded-full ${recording ? "bg-[#f45b87]" : "bg-[#36c6ed]"}`}
                style={{ height: `${10 + (index % 5) * 4}px` }}
              />
            ))}
          </div>
          <button
            aria-label={recording ? "Stop recording" : "Start recording"}
            disabled={speaking || !!text || paused}
            onClick={() => (recording ? rec.current?.stop() : record())}
            className={`mx-auto grid h-16 w-16 place-items-center rounded-full text-white shadow-lg transition ${recording ? "bg-[#e93679] shadow-pink-200" : "bg-[#258dce] shadow-sky-200"}`}
          >
            {recording ? <Square /> : <Mic />}
          </button>
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
            <button
              aria-label="Replay question"
              onClick={() => speak()}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2"
            >
              <Repeat2 size={17} /> Repeat
            </button>
            <button
              aria-label={mute ? "Unmute audio" : "Mute audio"}
              onClick={() => setMute(!mute)}
              className="rounded-full border border-slate-200 bg-white p-2"
            >
              {mute ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <select
              aria-label="Teacher voice"
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="max-w-36 rounded-full border border-slate-200 bg-white px-3 py-2"
            >
              <option value="">Teacher voice</option>
              {voices.map((v) => (
                <option key={v.name}>{v.name}</option>
              ))}
            </select>
            <button
              aria-label={
                slow ? "Use normal speaking speed" : "Use slow speaking speed"
              }
              onClick={() => setSlow(!slow)}
              className="rounded-full border border-slate-200 bg-white px-3 py-2"
            >
              {slow ? "Slow" : "Normal"}
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {auto ? "Hands-free mode" : "Manual mode"} · Your conversation stays
            private to this assessment session
          </p>
        </div>
      </div>
    </main>
  );
}
