import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { createWorker } from "tesseract.js";
import {
  ShieldAlert,
  ShieldCheck,
  Info,
  Mic,
  Camera,
  Search,
  History,
  AlertCircle,
  Clock,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const Api = axios.create({
  baseURL: "/api",
  timeout: 95_000,
  headers: { "Content-Type": "application/json" },
});

const App = () => {
  const [medicine, setMedicine] = useState("");
  const [food, setFood] = useState("");
  const [condition, setCondition] = useState("General");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

  const [detectedMeds, setDetectedMeds] = useState([]);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState("");
  const [scanBusy, setScanBusy] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const fileInputRef = useRef(null);
  const ocrWorkerRef = useRef(null);
  const ocrInitPromiseRef = useRef(null);

  useEffect(() => {
    return () => {
      if (uploadedPreviewUrl) URL.revokeObjectURL(uploadedPreviewUrl);
    };
  }, [uploadedPreviewUrl]);

  const handleCheck = async (e) => {
    e?.preventDefault();
    if (!medicine?.trim() || !food?.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const response = await Api.post("/check-interaction", {
        medicine_name: medicine.trim(),
        food_item: food.trim(),
        health_condition: condition,
      });
      setResult(response.data);
      setHistory((prev) => {
        const merged = [
          response.data,
          ...prev.filter(
            (h) =>
              !(
                h.medicine === response.data?.medicine &&
                h.food_item === response.data?.food_item
              )
          ),
        ];
        return merged.slice(0, 24);
      });
    } catch (err) {
      setError(
        "Failed to check interaction. Please ensure the backend is running."
      );
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getRiskColor = (level) => {
    switch (level) {
      case "Dangerous":
        return "text-error bg-error/10 border-error/20";
      case "Caution":
        return "text-warning bg-warning/10 border-warning/20";
      default:
        return "text-success bg-success/10 border-success/20";
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Speech recognition is not supported in this browser. Try Chrome."
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    const transcriptPromise = new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };

      recognition.onaudiostart = () => {
        console.log("[MediMeal Voice] Mic / audio pipeline started");
      };

      recognition.onresult = (event) => {
        const chunks = [];
        for (let i = 0; i < event.results.length; i += 1) {
          try {
            if (event.results[i].isFinal) {
              const t = event.results[i][0]?.transcript ?? "";
              if (t.trim()) chunks.push(t.trim());
            }
          } catch {
            /* ignore */
          }
        }
        const fallbackLast =
          event.results[event.results.length - 1]?.[0]?.transcript ?? "";
        const transcript =
          (chunks.length ? chunks.join(" ") : fallbackLast).trim();

        console.log("[MediMeal Voice] Transcript received:", transcript);
        finish(transcript);
      };

      recognition.onerror = (ev) => {
        if (ev.error === "no-speech" || ev.error === "aborted") {
          console.log("[MediMeal Voice] Recognition closed:", ev.error);
          finish("");
          return;
        }
        console.warn("[MediMeal Voice] Recognition error:", ev.error);
        setError(`Voice error: ${ev.error}`);
        finish("");
      };

      recognition.onend = () => {
        console.log("[MediMeal Voice] recognition session ended");
        setTimeout(() => {
          finish("");
        }, 250);
      };
    });

    void (async () => {
      try {
        setVoiceBusy(true);
        setError(null);
        console.log("[MediMeal Voice] Microphone recognition starting");

        try {
          recognition.start();
        } catch (startErr) {
          console.warn("[MediMeal Voice] recognition.start failed:", startErr);
          setError(
            "Voice is already listening or unavailable. Wait a moment and try again."
          );
          return;
        }

        const transcript = await Promise.race([
          transcriptPromise,
          new Promise((resolve) =>
            setTimeout(() => {
              console.warn("[MediMeal Voice] Transcript wait timed out (25s)");
              resolve("");
            }, 25_000)
          ),
        ]);

        console.log(
          "[MediMeal Voice] Transcript settled for NLP:",
          transcript || "(empty)"
        );

        if (!transcript) {
          console.log("[MediMeal Voice] No transcript — NLP skipped");
          return;
        }

        console.log("[MediMeal Voice] NLP parse request sending…");
        const { data } = await Api.post("/parse-voice-query", {
          audio_text: transcript,
        });

        const nextMed =
          data.medicine ?? data.medicine_name ?? data.detected_medicine ?? "";
        const nextFood = data.food ?? data.food_item ?? "";

        console.log("[MediMeal Voice] Parsed medicine:", nextMed || "(none)");
        console.log("[MediMeal Voice] Parsed food:", nextFood || "(none)");

        if (nextMed) {
          const v = String(nextMed).trim();
          setMedicine(v);
          console.log("[MediMeal Voice] setMedicine:", v);
        }
        if (nextFood) {
          const v = String(nextFood).trim();
          setFood(v);
          console.log("[MediMeal Voice] setFood:", v);
        }
      } catch (err) {
        console.error("[MediMeal Voice] NLP / network error:", err);
        if (axios.isAxiosError(err) && err.code === "ECONNABORTED") {
          setError("Voice parsing timed out. Try again.");
        } else {
          setError("Voice parsing failed. Is the backend running?");
        }
      } finally {
        setVoiceBusy(false);
        console.log("[MediMeal Voice] Voice busy cleared");
      }
    })();
  };

  const getOcrWorker = async () => {
    if (ocrWorkerRef.current) return ocrWorkerRef.current;
    if (!ocrInitPromiseRef.current) {
      ocrInitPromiseRef.current = (async () => {
        console.log("[MediMeal OCR] Initializing Tesseract worker");
        const worker = await createWorker("eng", 1, {
          logger: (m) => {
            if (m?.status && m?.progress != null) {
              console.log(
                `[MediMeal OCR] ${m.status} (${Math.round(m.progress * 100)}%)`
              );
            }
          },
        });
        console.log("[MediMeal OCR] Tesseract worker ready, language: eng");
        ocrWorkerRef.current = worker;
        return worker;
      })().catch((err) => {
        ocrInitPromiseRef.current = null;
        throw err;
      });
    }
    return ocrInitPromiseRef.current;
  };

  const extractMedicinesFromText = (text) => {
    const source = String(text || "").toLowerCase();
    if (!source.trim()) return [];
    const knownMedicines = [
      "aspirin",
      "warfarin",
      "metformin",
      "amoxicillin",
      "paracetamol",
      "acetaminophen",
      "pantoprazole",
      "cetirizine",
      "ibuprofen",
      "atorvastatin",
      "lisinopril",
      "omeprazole",
      "amlodipine",
      "metoprolol",
      "levothyroxine",
    ];
    const found = knownMedicines.filter((med) => source.includes(med));
    return [...new Set(found.map((m) => m[0].toUpperCase() + m.slice(1)))];
  };

  const handlePrescriptionPick = (e) => {
    const inputEl = fileInputRef.current ?? e?.currentTarget;
    const file = inputEl?.files?.[0];
    if (!file) {
      console.log("[MediMeal OCR] No file chosen");
      return;
    }

    console.log(
      "[MediMeal OCR] File selected:",
      file.name,
      file.type || "(mime unknown)",
      `~${Math.round(file.size / 1024)}KB`
    );
    const nextPreviewUrl = URL.createObjectURL(file);
    setUploadedPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextPreviewUrl;
    });

    void (async () => {
      setScanBusy(true);
      setError(null);
      console.log("[MediMeal OCR] OCR started");
      try {
        const worker = await getOcrWorker();
        const {
          data: { text },
        } = await worker.recognize(file);
        const extractedText = String(text || "").trim();
        console.log("[MediMeal OCR] OCR finished");
        console.log(
          "[MediMeal OCR] Extracted text:",
          extractedText.slice(0, 1200) || "(empty)"
        );

        let meds = extractMedicinesFromText(extractedText);
        if (!meds.length) {
          console.log(
            "[MediMeal OCR] No medicines from local OCR text, trying backend extractor"
          );
          const reader = new FileReader();
          const dataUrl = await new Promise((resolve, reject) => {
            reader.onerror = () => reject(new Error("FileReader failed"));
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
          });
          const base64 =
            typeof dataUrl === "string" && dataUrl.includes(",")
              ? dataUrl.split(",")[1]
              : "";
          if (base64) {
            const { data } = await Api.post("/scan-prescription", {
              image_b64: base64,
              mime_type: file.type || undefined,
            });
            const backendMeds =
              data.detected_medicines ??
              data.extracted_medicines ??
              data.medicines ??
              [];
            meds = Array.isArray(backendMeds)
              ? backendMeds
                  .map((m) => (m != null ? String(m).trim() : ""))
                  .filter(Boolean)
              : [];
          }
        }

        console.log("[MediMeal OCR] Medicines extracted:", meds);
        if (meds.length) {
          setDetectedMeds(meds);
          setMedicine(meds[0]);
          console.log("[MediMeal OCR] State updated with medicines:", meds);
        } else {
          setDetectedMeds([]);
          console.log("[MediMeal OCR] No medicines detected from OCR");
        }
      } catch (err) {
        console.error("[MediMeal OCR] OCR error:", err);
        setError("Prescription scan failed. Please try another image.");
      } finally {
        setScanBusy(false);
        if (inputEl) inputEl.value = "";
        console.log("[MediMeal OCR] OCR flow finished — scan busy cleared");
      }
    })();
  };

  const restoreFromHistory = (item) => {
    setMedicine(item.medicine ?? "");
    setFood(item.food_item ?? "");
    setCondition("General");
    setResult(item);
    setShowHistory(false);
  };

  const sideEffects = result?.side_effects ?? [];
  const saferAlternatives = result?.safer_alternatives ?? [];
  const quickActions = result?.quick_actions ?? [];

  return (
    <div className="min-h-screen bg-background pb-12">
      <header className="bg-white border-b border-surface-dim sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <ShieldCheck className="text-white w-5 h-5" />
            </div>
            <h1 className="text-xl font-display text-primary">MediMeal AI</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className={`p-2 rounded-full transition-colors ${showHistory ? "bg-secondary/10 text-secondary" : "text-on-surface-variant hover:bg-surface-container"}`}
            aria-expanded={showHistory}
            aria-label="Toggle interaction history"
          >
            <History className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-8 space-y-6">
        <AnimatePresence>
          {showHistory && history.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="glass-card overflow-hidden"
            >
              <div className="p-4 border-b border-surface-dim flex items-center justify-between">
                <h2 className="text-lg">Recent checks</h2>
                <span className="text-xs text-on-surface-variant">
                  Tap to restore
                </span>
              </div>
              <ul className="max-h-52 overflow-auto divide-y divide-surface-dim">
                {history.slice(0, 8).map((h, i) => (
                  <li key={`${h.medicine}-${h.food_item}-${i}`}>
                    <button
                      type="button"
                      onClick={() => restoreFromHistory(h)}
                      className="w-full text-left px-4 py-3 hover:bg-surface-container-low flex justify-between gap-4"
                    >
                      <span className="font-medium truncate">
                        {h.medicine}{" "}
                        <span className="text-on-surface-variant font-normal">
                          + {h.food_item}
                        </span>
                      </span>
                      <span className="text-sm shrink-0 text-on-surface-variant">
                        {h.safety_score}%
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>

        <section className="glass-card p-6 space-y-6">
          <div>
            <h2 className="text-2xl mb-1">Interaction Checker</h2>
            <p className="text-sm text-on-surface-variant">
              Compare a medicine with a food or drink before you combine them.
            </p>
          </div>

          <form onSubmit={handleCheck} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-on-surface-variant">
                  Medicine name
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant pointer-events-none" />
                  <input
                    type="text"
                    placeholder="e.g. Warfarin, Metformin"
                    className="input-field-icon"
                    value={medicine}
                    onChange={(e) => setMedicine(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-on-surface-variant">
                  Food or drink
                </label>
                <div className="relative">
                  <RefreshCw className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant pointer-events-none" />
                  <input
                    type="text"
                    placeholder="e.g. Spinach, grapefruit juice"
                    className="input-field-icon"
                    value={food}
                    onChange={(e) => setFood(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <button
                type="button"
                onClick={startVoiceInput}
                disabled={voiceBusy}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 -ml-2 text-left hover:bg-surface-container transition-colors disabled:opacity-60"
              >
                {voiceBusy ? (
                  <Loader2 className="w-5 h-5 text-secondary animate-spin shrink-0" />
                ) : (
                  <Mic className="w-5 h-5 text-secondary shrink-0 hover:scale-110 transition-transform" />
                )}
                <span className="text-xs text-on-surface-variant italic">
                  {voiceBusy ? "Listening…" : "Voice input"}
                </span>
              </button>

              <div className="hidden sm:block w-px bg-surface-dim self-stretch min-h-[24px]" />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={scanBusy}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 -ml-2 sm:ml-0 text-left hover:bg-surface-container transition-colors disabled:opacity-60"
              >
                {scanBusy ? (
                  <Loader2 className="w-5 h-5 text-secondary animate-spin shrink-0" />
                ) : (
                  <Camera className="w-5 h-5 text-secondary shrink-0 hover:scale-110 transition-transform" />
                )}
                <span className="text-xs text-on-surface-variant italic">
                  {scanBusy ? "Scanning…" : "Scan prescription"}
                </span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePrescriptionPick}
              />
            </div>

            {detectedMeds.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg bg-surface-container-low border border-surface-dim p-4 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-secondary shrink-0" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-on-surface">
                    OCR — detected medicines
                  </h3>
                </div>
                <p className="text-xs text-on-surface-variant">
                  Tap a chip to use it as the primary medicine name for the
                  checker.
                </p>
                <div className="flex flex-wrap gap-2">
                  {detectedMeds.map((med, i) => (
                    <button
                      key={`${med}-${i}`}
                      type="button"
                      onClick={() => setMedicine(med)}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                        medicine === med
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-white text-on-surface border-surface-dim hover:border-secondary/40"
                      }`}
                    >
                      {med}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
            {uploadedPreviewUrl && (
              <div className="rounded-lg bg-surface-container-low border border-surface-dim p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-on-surface">
                  Uploaded prescription
                </h3>
                <img
                  src={uploadedPreviewUrl}
                  alt="Uploaded prescription"
                  className="w-full max-h-72 object-contain rounded-md border border-surface-dim bg-white"
                />
              </div>
            )}

            <div className="pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-surface-dim mt-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold">Condition</span>
                <select
                  className="bg-surface-container border border-transparent rounded-md px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-secondary"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                >
                  <option>General</option>
                  <option>Diabetes</option>
                  <option>Pregnancy</option>
                  <option>Kidney Disease</option>
                </select>
              </div>
              <button type="submit" disabled={loading} className="btn-primary flex items-center justify-center gap-2 w-full sm:w-auto">
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing…
                  </>
                ) : (
                  "Check Safety"
                )}
              </button>
            </div>
          </form>
        </section>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-4 bg-error/10 text-error rounded-lg flex items-start gap-3 glass-card border-error/30"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span className="text-sm">{error}</span>
            </motion.div>
          )}

          {result && !loading && (
            <motion.div
              key={`${result.medicine}-${result.food_item}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div
                className={`p-8 rounded-lg border-2 flex flex-col md:flex-row items-center justify-between gap-6 ${getRiskColor(result.risk_level)}`}
              >
                <div className="text-center md:text-left">
                  <h3 className="text-lg opacity-80 uppercase tracking-widest mb-1">
                    Safety score
                  </h3>
                  <div className="text-6xl font-display font-bold">
                    {result.safety_score}%
                  </div>
                  <div className="mt-2 text-xl font-semibold flex items-center gap-2 justify-center md:justify-start">
                    {result.risk_level === "Safe" ? (
                      <ShieldCheck className="w-6 h-6" />
                    ) : (
                      <ShieldAlert className="w-6 h-6" />
                    )}
                    {result.risk_level} risk
                  </div>
                  {result.summary && (
                    <p className="mt-3 text-sm max-w-md opacity-90">
                      {result.summary}
                    </p>
                  )}
                </div>
                <div className="w-32 h-32 relative flex items-center justify-center shrink-0">
                  <svg className="w-full h-full transform -rotate-90 text-current">
                    <circle
                      cx="64"
                      cy="64"
                      r="58"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="transparent"
                      className="opacity-20"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r="58"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="transparent"
                      strokeDasharray={364}
                      strokeDashoffset={
                        364 - (364 * (result.safety_score ?? 0)) / 100
                      }
                      strokeLinecap="round"
                      className="transition-all duration-1000 ease-out"
                    />
                  </svg>
                </div>
              </div>

              <div className="glass-card p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {result.interaction_type && (
                    <span className="text-xs font-bold uppercase tracking-wider px-2 py-1 rounded bg-secondary/10 text-secondary border border-secondary/20">
                      {result.interaction_type}
                    </span>
                  )}
                  {typeof result.confidence_score === "number" && (
                    <span className="text-xs text-on-surface-variant">
                      Confidence {result.confidence_score}%
                    </span>
                  )}
                </div>

                <div className="flex items-start gap-3">
                  <div className="mt-1 p-2 bg-secondary/10 rounded-lg shrink-0">
                    <Info className="w-5 h-5 text-secondary" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg mb-2">Analysis &amp; recommendation</h3>
                    <p className="text-on-surface-variant leading-relaxed">
                      {result.explanation}
                    </p>
                  </div>
                </div>

                {result.why_this_matters && (
                  <div className="pl-0 md:pl-[52px] space-y-1">
                    <h4 className="text-sm font-bold text-on-surface">
                      Why this matters
                    </h4>
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      {result.why_this_matters}
                    </p>
                  </div>
                )}

                {quickActions.length > 0 && (
                  <div className="pl-0 md:pl-[52px] space-y-2">
                    <h4 className="text-sm font-bold uppercase tracking-wider">
                      Quick actions
                    </h4>
                    <ul className="space-y-1.5">
                      {quickActions.map((action, i) => (
                        <li
                          key={i}
                          className="text-sm text-on-surface-variant flex gap-2"
                        >
                          <span className="text-secondary shrink-0">•</span>
                          {action}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.timing_visual && (
                  <div className="pl-0 md:pl-[52px]">
                    <h4 className="text-xs font-bold uppercase opacity-60 mb-1">
                      Timing overview
                    </h4>
                    <p className="text-sm font-medium">{result.timing_visual}</p>
                  </div>
                )}

                {sideEffects.length > 0 && (
                  <div className="pl-0 md:pl-[52px] space-y-2">
                    <h4 className="text-sm font-bold uppercase tracking-wider text-error">
                      Possible side effects
                    </h4>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {sideEffects.map((effect, i) => (
                        <li
                          key={i}
                          className="text-sm flex items-center gap-2 text-on-surface-variant"
                        >
                          <span className="w-1.5 h-1.5 bg-error rounded-full shrink-0" />
                          {effect}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="bg-surface-container-low p-4 rounded-lg flex items-center gap-4">
                  <Clock className="w-5 h-5 opacity-60 shrink-0" />
                  <div>
                    <span className="text-xs font-bold uppercase block opacity-50">
                      Timing recommendation
                    </span>
                    <span className="text-sm font-medium">
                      {result.timing_recommendation}
                    </span>
                  </div>
                </div>

                {result.health_condition_impact && (
                  <div className="bg-warning/10 border border-warning/20 p-4 rounded-lg">
                    <h4 className="text-sm font-bold mb-1">Condition note</h4>
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      {result.health_condition_impact}
                    </p>
                  </div>
                )}

                {saferAlternatives.length > 0 && (
                  <div className="pt-4 border-t border-surface-dim">
                    <h4 className="text-sm font-bold mb-3">
                      Safer alternatives
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {saferAlternatives.map((alt, i) => (
                        <span
                          key={i}
                          className="px-3 py-1 bg-success/10 text-success rounded-full text-sm font-medium border border-success/20"
                        >
                          {alt}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {(result.dynamic_emergency_message || result.emergency_alert) && (
                <div className="space-y-3">
                  {result.emergency_alert && (
                    <div className="p-6 bg-error text-white rounded-lg shadow-lg flex items-start gap-4">
                      <AlertCircle className="w-10 h-10 animate-pulse shrink-0" />
                      <div>
                        <h4 className="text-xl font-bold mb-1 underline">
                          Emergency alert
                        </h4>
                        <p className="text-sm opacity-95">
                          {result.emergency_alert}
                        </p>
                      </div>
                    </div>
                  )}
                  {result.dynamic_emergency_message && (
                    <div className="p-4 rounded-lg border border-error/40 bg-error/5 text-error text-sm leading-relaxed">
                      {result.dynamic_emergency_message}
                    </div>
                  )}
                </div>
              )}

              {result.disclaimer && (
                <p className="text-[10px] text-center text-on-surface-variant opacity-70 px-4 md:px-12 leading-snug">
                  {result.disclaimer}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

export default App;
