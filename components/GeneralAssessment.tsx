"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Mic, Square } from "lucide-react";
import AjaySirAvatar, { type AvatarState } from "./AjaySirAvatar";
import { EnglishHouseLogo } from "./english-house-logo";
import {
  assessmentOpening,
  generalQuestions,
} from "@/lib/assessment/general-english";
import type { Answer, makeReport } from "@/lib/assessment/general-scoring";
type Step = "home" | "prepare" | "intro" | "quiz" | "analysis" | "report";
type AnswerMode = "speak" | "type";
type Report = ReturnType<typeof makeReport>;
export default function GeneralAssessment() {
  const [step, setStep] = useState<Step>("home"),
    [name, setName] = useState(""),
    [mode, setMode] = useState<AnswerMode>("speak"),
    [auto, setAuto] = useState(false),
    [slow, setSlow] = useState(false),
    [index, setIndex] = useState(0),
    [answers, setAnswers] = useState<Answer[]>([]),
    [draft, setDraft] = useState(""),
    [avatar, setAvatar] = useState<AvatarState>("idle"),
    [recording, setRecording] = useState(false),
    [micLevel, setMicLevel] = useState(0),
    [paused, setPaused] = useState(false),
    [error, setError] = useState(""),
    [retryRecording, setRetryRecording] = useState(false),
    [report, setReport] = useState<Report | null>(null),
    [confirm, setConfirm] = useState(false),
    [micReady, setMicReady] = useState(false);
  const rec = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    chunks = useRef<Blob[]>([]),
    generation = useRef(0),
    speechId = useRef(0),
    playback = useRef(false),
    audioContext = useRef<AudioContext | null>(null),
    silenceTimer = useRef<number | null>(null),
    locked = useRef(false),
    pending = useRef(false),
    controller = useRef<AbortController | null>(null),
    stepRef = useRef<Step>("home"),
    autoRef = useRef(false),
    pausedRef = useRef(false),
    acceptRef = useRef<(answer: string) => Promise<void>>(async () => {});
  autoRef.current = auto;
  pausedRef.current = paused;
  function stop(discard = false) {
    if (discard) generation.current++;
    speechId.current++;
    playback.current = false;
    if (silenceTimer.current) window.clearTimeout(silenceTimer.current);
    audioContext.current?.close().catch(() => {});
    audioContext.current = null;
    if (rec.current?.state === "recording") rec.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    setRecording(false);
    setMicLevel(0);
    speechSynthesis.cancel();
  }
  function navigate(next: Step) {
    stepRef.current = next;
    setStep(next);
    setError("");
    history.pushState({ step: next }, "", next === "home" ? "/" : `/#${next}`);
  }
  useEffect(() => {
    const back = (event: PopStateEvent) => {
      if (stepRef.current === "quiz") {
        stop(true);
        setPaused(true);
        pausedRef.current = true;
        setConfirm(true);
        history.pushState({ step: "quiz" }, "", "/#quiz");
        return;
      }
      const target = (event.state?.step || "home") as Step;
      stop(true);
      stepRef.current = target;
      setStep(target);
    };
    const hide = () => {
      if (document.hidden) {
        stop(true);
        setPaused(true);
        pausedRef.current = true;
        setAvatar("paused");
      }
    };
    window.addEventListener("popstate", back);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("visibilitychange", hide);
      stop(true);
    };
  }, []);
  function speak(q = index, after?: () => void) {
    if (rec.current?.state === "recording") stop(true);
    const id = ++speechId.current;
    playback.current = true;
    speechSynthesis.cancel();
    setAvatar("speaking");
    setError("");
    const current = generalQuestions[q],
      en = new SpeechSynthesisUtterance(current.prompt);
    en.lang = "en-IN";
    en.rate = slow ? 0.78 : 0.92;
    const voices = speechSynthesis.getVoices();
    en.voice = voices.find((v) => v.lang.toLowerCase() === "en-in") || null;
    const done = () => {
      if (id !== speechId.current) return;
      playback.current = false;
      setAvatar("idle");
      after?.();
    };
    const failed = (event: SpeechSynthesisErrorEvent) => {
      if (id !== speechId.current) return;
      playback.current = false;
      setAvatar("idle");
      if (event.error !== "canceled" && event.error !== "interrupted")
        setError(
          "Ajay Sir could not play this question. Read it below or select Repeat question.",
        );
    };
    en.onstart = () => {
      if (id === speechId.current) setAvatar("speaking");
    };
    en.onerror = failed;
    const mlVoice = voices.find((v) => v.lang.toLowerCase() === "ml-in");
    const ml = new SpeechSynthesisUtterance(current.malayalam);
    ml.lang = "ml-IN";
    if (mlVoice) ml.voice = mlVoice;
    en.onend = () => {
      if (id !== speechId.current) return;
      try {
        speechSynthesis.speak(ml);
      } catch {
        playback.current = false;
        setAvatar("idle");
        setError(
          "Ajay Sir could not play the Malayalam question. Read it below or select Repeat question.",
        );
      }
    };
    ml.onend = done;
    ml.onerror = failed;
    try {
      speechSynthesis.speak(en);
    } catch {
      playback.current = false;
      setAvatar("idle");
      setError(
        "Ajay Sir could not play this question. Read it below or select Repeat question.",
      );
    }
  }
  async function microphoneCheck() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      setMicReady(true);
      setError("");
    } catch {
      setError("Please allow microphone access to continue.");
    }
  }
  async function record() {
    if (recording || playback.current || pausedRef.current || locked.current)
      return;
    setRetryRecording(false);
    setError("");
    try {
      const id = ++generation.current,
        s = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== generation.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      const r = new MediaRecorder(s);
      rec.current = r;
      chunks.current = [];
      r.ondataavailable = (e) => chunks.current.push(e.data);
      r.onstop = async () => {
        setMicLevel(0);
        if (silenceTimer.current) window.clearTimeout(silenceTimer.current);
        audioContext.current?.close().catch(() => {});
        audioContext.current = null;
        s.getTracks().forEach((t) => t.stop());
        if (id !== generation.current) return;
        setRecording(false);
        setAvatar("thinking");
        const form = new FormData();
        form.append(
          "audio",
          new Blob(chunks.current, { type: r.mimeType || "audio/webm" }),
          "answer.webm",
        );
        try {
          const response = await fetch("/api/transcribe", {
            method: "POST",
            body: form,
            signal: AbortSignal.timeout(30000),
          });
          const data = await response.json();
          if (!response.ok || !data.transcript?.trim())
            throw Error(data.error || "Please try recording again.");
          if (id !== generation.current) return;
          setDraft(data.transcript);
          setAvatar("idle");
          if (autoRef.current && !pausedRef.current)
            await acceptRef.current(data.transcript);
        } catch (e) {
          setRetryRecording(true);
          setError(
            e instanceof Error && e.name === "TimeoutError"
              ? "Transcription timed out. Please retry your recording."
              : e instanceof TypeError
                ? "The server could not be reached. Check the local app connection, then retry your recording."
                : e instanceof Error
                  ? e.message
                  : "Transcription failed",
          );
          setAvatar("encouraging");
        }
      };
      r.start();
      setRecording(true);
      setAvatar("listening");
      if (typeof AudioContext !== "undefined") {
        try {
          const context = new AudioContext();
          audioContext.current = context;
          const source = context.createMediaStreamSource(s);
          const analyser = context.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);
          const levels = new Uint8Array(analyser.fftSize);
          let heard = false;
          let lastVoice = Date.now();
          const monitor = () => {
            if (r.state !== "recording") return;
            analyser.getByteTimeDomainData(levels);
            const rms = Math.sqrt(
              levels.reduce(
                (sum, sample) => sum + ((sample - 128) / 128) ** 2,
                0,
              ) / levels.length,
            );
            setMicLevel(Math.min(1, rms * 8));
            if (rms > 0.035) {
              heard = true;
              lastVoice = Date.now();
            }
            if (autoRef.current && heard && Date.now() - lastVoice > 1200)
              r.stop();
            else silenceTimer.current = window.setTimeout(monitor, 100);
          };
          monitor();
        } catch {
          // Manual stop and the maximum recording time remain available.
        }
      }
      setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 45000);
    } catch {
      setRetryRecording(true);
      setError("Please allow microphone access to continue.");
    }
  }
  async function finish(all: Answer[]) {
    if (pending.current) return;
    pending.current = true;
    setAvatar("thinking");
    navigate("analysis");
    const abort = new AbortController();
    const timeout = window.setTimeout(() => abort.abort(), 60000);
    controller.current = abort;
    try {
      const response = await fetch("/api/general-evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: all, name }),
        signal: abort.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok)
        throw Error(
          data?.error ||
            `Report generation failed (HTTP ${response.status}). Please retry.`,
        );
      if (
        !data?.report ||
        typeof data.report.score !== "number" ||
        !Array.isArray(data.report.answers) ||
        data.report.answers.length !== 10
      )
        throw Error(
          "The report response was incomplete. Your answers are saved; please retry.",
        );
      setReport(data.report);
      setAvatar("completed");
      navigate("report");
    } catch (e) {
      if (abort.signal.aborted && stepRef.current !== "analysis") return;
      setError(
        (e as Error).name === "AbortError"
          ? "Report generation timed out. Your answers are saved; please retry."
          : e instanceof TypeError
            ? "The report server could not be reached. Your answers are saved; please retry."
            : e instanceof Error
              ? e.message
              : "Report unavailable. Your answers are saved; please retry.",
      );
    } finally {
      window.clearTimeout(timeout);
      if (controller.current === abort) controller.current = null;
      pending.current = false;
    }
  }
  async function accept(value = draft) {
    if (!value.trim() || locked.current) return;
    locked.current = true;
    const next = [...answers, { id: index + 1, answer: value }];
    setAnswers(next);
    setDraft("");
    try {
      if (index === 9) await finish(next);
      else {
        setIndex(index + 1);
        locked.current = false;
        if (autoRef.current && !pausedRef.current) speak(index + 1, record);
      }
    } finally {
      locked.current = false;
    }
  }
  acceptRef.current = accept;
  function skip() {
    if (locked.current) return;
    const next = [...answers, { id: index + 1, answer: null }];
    setAnswers(next);
    setDraft("");
    if (index === 9) finish(next);
    else {
      setIndex(index + 1);
      if (autoRef.current && !pausedRef.current) speak(index + 1, record);
    }
  }
  function finishAssessment() {
    stop(true);
    const complete = [
      ...answers,
      ...generalQuestions
        .slice(index)
        .filter((q) => !answers.some((a) => a.id === q.id))
        .map((q) => ({ id: q.id, answer: null })),
    ].sort((a, b) => a.id - b.id);
    setAnswers(complete);
    finish(complete);
  }
  function back() {
    if (step === "quiz") {
      stop(true);
      setPaused(true);
      pausedRef.current = true;
      setConfirm(true);
    } else if (step === "intro") navigate("prepare");
    else if (step === "prepare") navigate("home");
    else if (step === "report") navigate("home");
    else if (step === "analysis") {
      controller.current?.abort();
      navigate("quiz");
    }
  }
  function leave() {
    stop(true);
    controller.current?.abort();
    setAnswers([]);
    setIndex(0);
    setDraft("");
    setPaused(false);
    setConfirm(false);
    navigate("prepare");
  }
  const btn = "rounded-full bg-[#ed3975] px-6 py-3 font-bold text-white";
  return (
    <main className="min-h-screen bg-[#f8fafc] p-4 text-[#111827]">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-3 py-3">
          {step !== "home" ? (
            <button
              onClick={back}
              className="flex items-center gap-2 rounded-full border px-4 py-2"
            >
              <ArrowLeft size={17} />
              Back
            </button>
          ) : (
            <span />
          )}
          <EnglishHouseLogo />
        </header>
        {step === "home" && (
          <section className="grid items-center gap-8 py-14 md:grid-cols-2">
            <div>
              <p className="font-bold text-[#ed3975]">
                GENERAL ENGLISH ASSESSMENT
              </p>
              <h1 className="mt-4 text-5xl font-extrabold leading-tight">
                How Good Is Your{" "}
                <span className="text-[#ed3975]">English?</span>
              </h1>
              <p className="mt-5 text-lg text-slate-600">
                Speak or type your answers to ten everyday questions from Ajay
                Sir. Discover your grammar strengths, common mistakes and what
                to practise next.
              </p>
              <button
                onClick={() => navigate("prepare")}
                className={`mt-7 ${btn}`}
              >
                Start Free Assessment
              </button>
              <p className="mt-6 text-sm text-slate-500">
                10 Questions · Approx. 5 Minutes · Instant Feedback ·
                Personalised Report
              </p>
            </div>
            <div>
              <AjaySirAvatar state={avatar} />
              <button
                onClick={() => {
                  const u = new SpeechSynthesisUtterance(
                    "Hi! I'm Ajay Sir from English House. Let's have a friendly conversation.",
                  );
                  u.onstart = () => setAvatar("greeting");
                  u.onend = () => setAvatar("idle");
                  speechSynthesis.speak(u);
                }}
                className="mt-3 w-full rounded-full border p-3 font-bold"
              >
                Meet Ajay Sir
              </button>
            </div>
          </section>
        )}
        {step === "prepare" && (
          <section className="mx-auto max-w-lg rounded-3xl bg-white p-7">
            <h1 className="text-3xl font-bold">Choose how to answer</h1>
            <p className="mt-3 text-slate-600">
              Answer in English using your voice or keyboard. Both use the same
              ten questions and grading.
            </p>
            <fieldset className="mt-5">
              <legend className="font-semibold">Answer method</legend>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <label
                  className={`cursor-pointer rounded-xl border p-3 ${mode === "speak" ? "border-[#258dce] bg-[#eaf5ff]" : ""}`}
                >
                  <input
                    type="radio"
                    name="answer-method"
                    value="speak"
                    checked={mode === "speak"}
                    onChange={() => setMode("speak")}
                  />{" "}
                  Speak answers
                </label>
                <label
                  className={`cursor-pointer rounded-xl border p-3 ${mode === "type" ? "border-[#258dce] bg-[#eaf5ff]" : ""}`}
                >
                  <input
                    type="radio"
                    name="answer-method"
                    value="type"
                    checked={mode === "type"}
                    onChange={() => {
                      setMode("type");
                      setAuto(false);
                    }}
                  />{" "}
                  Type answers
                </label>
              </div>
            </fieldset>
            <label className="mt-5 block">
              First name (optional)
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 40))}
                className="mt-2 w-full rounded-xl border p-3"
              />
            </label>
            {mode === "speak" && (
              <>
                <button
                  onClick={microphoneCheck}
                  className="mt-5 w-full rounded-xl border p-3"
                >
                  {micReady
                    ? "Microphone ready · Check again"
                    : "Check microphone"}
                </button>
                <label className="mt-4 flex gap-2">
                  <input
                    type="checkbox"
                    checked={auto}
                    onChange={(e) => setAuto(e.target.checked)}
                  />
                  Hands-free mode
                </label>
                <p className="mt-4 text-xs text-slate-500">
                  Your audio is sent for transcription and not stored by this
                  app.
                </p>
              </>
            )}
            {mode === "type" && (
              <p className="mt-4 text-xs text-slate-500">
                Your typed answers are used only to prepare this session&apos;s
                report.
              </p>
            )}
            <button
              onClick={() => navigate("intro")}
              className={`mt-6 w-full ${btn}`}
            >
              Meet Ajay Sir
            </button>
          </section>
        )}
        {step === "intro" && (
          <section className="mx-auto max-w-2xl rounded-3xl bg-white p-7 text-center">
            <AjaySirAvatar state={avatar} />
            <p className="mt-5">{assessmentOpening}</p>
            <button
              onClick={() => {
                const u = new SpeechSynthesisUtterance(assessmentOpening);
                u.lang = "en-IN";
                u.onstart = () => setAvatar("greeting");
                u.onend = () => setAvatar("idle");
                speechSynthesis.speak(u);
              }}
              className="mt-4 rounded-full border px-5 py-2"
            >
              Hear introduction
            </button>
            <button
              onClick={() => {
                navigate("quiz");
                if (mode === "speak") speak(0, auto ? record : undefined);
              }}
              className={`mt-4 w-full ${btn}`}
            >
              Start Assessment
            </button>
          </section>
        )}
        {step === "quiz" && (
          <section className="rounded-3xl bg-white p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <b>General English Assessment</b>
              <div className="flex items-center gap-2 text-sm">
                <span>Question {index + 1} of 10</span>
                <button
                  onClick={() => {
                    if (paused) {
                      setPaused(false);
                      pausedRef.current = false;
                      setAvatar("idle");
                    } else {
                      stop(true);
                      setPaused(true);
                      pausedRef.current = true;
                      setAvatar("paused");
                    }
                  }}
                  className="rounded-full border px-3 py-2"
                >
                  {paused ? "Resume" : "Pause"}
                </button>
                <button
                  onClick={finishAssessment}
                  className="rounded-full border border-pink-200 px-3 py-2 font-semibold text-[#ed3975]"
                >
                  Finish Assessment
                </button>
              </div>
            </div>
            <div className="mt-4 flex gap-1">
              {generalQuestions.map((q, i) => (
                <i
                  key={q.id}
                  className={`h-1.5 flex-1 rounded-full ${i <= index ? "bg-[#ed3975]" : "bg-slate-100"}`}
                />
              ))}
            </div>
            <div className="mt-4 grid items-center gap-4 md:mt-6 md:grid-cols-2 md:gap-7">
              <AjaySirAvatar state={paused ? "paused" : avatar} />
              <div>
                <p className="text-xs font-bold text-[#258dce]">
                  {generalQuestions[index].section}
                </p>
                <h1 className="mt-3 text-xl font-bold">
                  How would you say this in English?
                </h1>
                <p
                  lang="ml"
                  className="mt-3 text-2xl font-semibold leading-relaxed sm:mt-5 sm:text-3xl"
                >
                  {generalQuestions[index].malayalam}
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  {generalQuestions[index].prompt}
                </p>
                {mode === "speak" && draft && (
                  <div className="mt-4 rounded-xl bg-[#eaf5ff] p-4">
                    <p>Your answer: {draft}</p>
                    <button onClick={() => accept()} className={`mt-3 ${btn}`}>
                      Use answer
                    </button>
                    <button
                      onClick={() => setDraft("")}
                      className="ml-2 rounded-full border px-4 py-2"
                    >
                      Retry
                    </button>
                  </div>
                )}
                {mode === "type" ? (
                  <div className="mt-5">
                    <label
                      htmlFor="typed-answer"
                      className="block font-semibold"
                    >
                      Your English answer
                    </label>
                    <textarea
                      id="typed-answer"
                      value={draft}
                      maxLength={1000}
                      rows={3}
                      onChange={(event) => setDraft(event.target.value)}
                      disabled={paused}
                      placeholder="Type your answer here"
                      className="mt-2 w-full rounded-xl border p-3 focus:border-[#258dce] focus:outline-none"
                    />
                    <button
                      onClick={() => accept()}
                      disabled={paused || !draft.trim()}
                      className={`mt-3 disabled:opacity-50 ${btn}`}
                    >
                      Submit answer
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 flex items-center gap-3 sm:mt-6">
                    <button
                      aria-label={
                        recording ? "Stop recording" : "Start recording"
                      }
                      disabled={paused || !!draft || avatar === "speaking"}
                      onClick={() => (recording ? stop() : record())}
                      className="grid h-16 w-16 place-items-center rounded-full bg-[#258dce] text-white disabled:opacity-50"
                    >
                      {recording ? <Square /> : <Mic />}
                    </button>
                    <span className="text-sm text-slate-500">
                      {recording
                        ? "Listening to you..."
                        : avatar === "speaking"
                          ? "Ajay Sir is asking the question..."
                          : "Tap to speak"}
                    </span>
                  </div>
                )}
                {mode === "speak" && (
                  <div
                    aria-label="Live microphone level"
                    className="mt-3 flex h-7 items-center gap-1"
                    role="img"
                  >
                    {Array.from({ length: 18 }, (_, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-[#ed3975] transition-[height] duration-75"
                        style={{
                          height: `${recording ? Math.max(4, Math.round(micLevel * (8 + (i % 5) * 6))) : 4}px`,
                        }}
                      />
                    ))}
                  </div>
                )}
                <div className="mt-5 flex flex-wrap gap-2 text-sm">
                  <button
                    onClick={() => speak()}
                    className="rounded-full border px-3 py-2"
                  >
                    Repeat question
                  </button>
                  <button
                    onClick={() => setSlow(!slow)}
                    className="rounded-full border px-3 py-2"
                  >
                    {slow ? "Normal speed" : "Speak more slowly"}
                  </button>
                  <button
                    onClick={() =>
                      setError(
                        "Say the Malayalam sentence in English using your own words. Keep the meaning.",
                      )
                    }
                    className="rounded-full border px-3 py-2"
                  >
                    Explain the task
                  </button>
                  <button
                    onClick={skip}
                    className="rounded-full border px-3 py-2"
                  >
                    Skip question
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
        {step === "analysis" && (
          <section className="mx-auto max-w-lg rounded-3xl bg-white p-8 text-center">
            <AjaySirAvatar state="thinking" compact className="mx-auto" />
            <h1 className="mt-5 text-2xl font-bold">
              Let&apos;s discover your strengths.
            </h1>
            <p className="mt-2 text-slate-600">Preparing your report</p>
            {error && (
              <p className="mt-4 text-red-700">
                Your answers are saved in this session. Try generating the
                report again.
              </p>
            )}
            {error && (
              <button onClick={() => finish(answers)} className={`mt-5 ${btn}`}>
                Retry Report
              </button>
            )}
          </section>
        )}
        {step === "report" && report && (
          <section className="rounded-3xl bg-white p-7">
            <h1 className="text-3xl font-bold">
              English House Assessment Report
            </h1>
            <p className="mt-2">
              {report.name} · {report.date}
            </p>
            <p className="mt-5 text-4xl font-extrabold text-[#258dce]">
              {report.score}/100
            </p>
            <p>{report.level} · Preliminary practice level</p>
            <p className="mt-2 text-sm text-slate-600">
              {mode === "type"
                ? "Based on your typed English translations. Speaking and pronunciation were not assessed."
                : "Based on your spoken English translations. Pronunciation was not scored."}
            </p>
            <p>
              {report.attempted} attempted · {report.skipped} skipped
            </p>
            <p className="mt-4">
              Basic English: {report.basic}/50 · Practical grammar:{" "}
              {report.practical}/50
            </p>
            <h2 className="mt-7 text-xl font-bold">Your skill scores</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {report.skills.map((skill) => (
                <div key={skill.name} className="rounded-xl border p-4">
                  <div className="flex justify-between gap-3 font-semibold">
                    <span>{skill.name}</span>
                    <span>
                      {skill.score}/{skill.max}
                    </span>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-[#258dce]"
                      style={{ width: `${(skill.score / skill.max) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <h2 className="mt-7 text-xl font-bold">Concepts</h2>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {report.concepts.map((c) => (
                <p key={c.name} className="rounded-xl border p-3">
                  {c.name}: {c.status}
                </p>
              ))}
            </div>
            <h2 className="mt-7 text-xl font-bold">Your answers</h2>
            <div className="mt-2 space-y-3">
              {report.answers.map((a) => (
                <article key={a.id} className="rounded-xl border p-4">
                  <p lang="ml" className="font-semibold">
                    {generalQuestions[a.id - 1].malayalam}
                  </p>
                  <p>Your answer: {a.answer || "Skipped"}</p>
                  <p>Suggested expression: {a.suggested}</p>
                  <p>Marks: {a.total}/10</p>
                  <p className="text-sm text-slate-600">
                    Grammar {a.marks.grammar}/4 · Meaning {a.marks.meaning}/3 ·
                    Sentence formation {a.marks.formation}/2 · Vocabulary{" "}
                    {a.marks.vocabulary}/1
                  </p>
                  <p>Why: {a.explanation}</p>
                  <p>Practice: {a.practice}</p>
                </article>
              ))}
            </div>
            <p className="mt-7 rounded-xl bg-[#eaf5ff] p-4">
              {report.feedback}
            </p>
            <h2 className="mt-7 text-xl font-bold">Seven-day practice plan</h2>
            {report.plan.map((p) => (
              <p key={p.day}>
                Day {p.day}: {p.activity}
              </p>
            ))}
            <div className="no-print mt-7 flex gap-3">
              <button
                onClick={() => window.print()}
                className="rounded-full border px-5 py-3"
              >
                Print PDF
              </button>
              <button
                onClick={() => {
                  setAnswers([]);
                  setIndex(0);
                  setReport(null);
                  navigate("home");
                }}
                className={btn}
              >
                Restart
              </button>
            </div>
          </section>
        )}
        {error && (
          <p
            role="alert"
            className="mx-auto mt-4 max-w-lg rounded-xl bg-pink-50 p-3 text-red-700"
          >
            {error}
            {step === "quiz" && retryRecording && (
              <button
                onClick={record}
                className="ml-3 rounded-full border border-red-300 px-3 py-1 font-semibold"
              >
                Retry Recording
              </button>
            )}
          </p>
        )}
      </div>
      {confirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Do you want to leave this assessment?"
          className="fixed inset-0 grid place-items-center bg-slate-900/50 p-4"
        >
          <div className="rounded-2xl bg-white p-6">
            <h2 className="text-xl font-bold">
              Do you want to leave this assessment?
            </h2>
            <p>Your current progress will be lost if you leave.</p>
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => {
                  setConfirm(false);
                  setPaused(false);
                  setAvatar("idle");
                }}
                className="rounded-full border px-4 py-2"
              >
                Continue Assessment
              </button>
              <button onClick={leave} className={btn}>
                Leave Assessment
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
