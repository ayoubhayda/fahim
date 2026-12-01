"use client";

import { ArrowLeft, ArrowUp, Camera, Check, Headset, Mic, PhoneCall, SquarePen, Square, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { FahimFace } from "@/components/brand/fahim-face";
import { useHandoffSheet } from "@/components/handoff/handoff-sheet";
import { useI18n } from "@/components/i18n-provider";
import { Button, IconButton, Spinner } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { myBookings } from "@/lib/actions/bookings";
import { newChat } from "@/lib/actions/handoff";
import { takeQueued, uploadPhoto } from "@/lib/client/image";
import { micSupported, startRecording, transcribe, type Recording } from "@/lib/client/recorder";
import { Speaker } from "@/lib/client/speaker";
import { useStoredFlag } from "@/lib/client/stored-flag";
import { cn } from "@/lib/cn";
import type { MyBooking } from "@/lib/services/bookings";
import { CallOverlay, type CallState } from "./call-overlay";
import { BookingCard, HandoffCard, NoteChip, StepCard } from "./message-parts";
import { useChat, type SendInput, type UiMessage } from "./use-chat";

type Props = {
  initial: UiMessage[];
  kind: "owner" | "guest";
  name: string | null;
  bookings: MyBooking[];
  placeNames: Record<string, string>;
  modelNames: Record<string, string>;
  voice: boolean;
  startCall: boolean;
  ask: "fault" | null;
};

type Attachment = { key: number; url: string; id: string | null };
type MicState = "off" | "recording" | "transcribing";

const VOICE_KEY = "fahim:voice";

export function ChatScreen({ initial, kind, name, bookings: initialBookings, placeNames, modelNames, voice, startCall, ask }: Props) {
  const { t, f, locale, href } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const handoff = useHandoffSheet();
  const chat = useChat(initial, locale);
  const { messages, busy } = chat;

  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [mic, setMic] = useState<MicState>("off");
  const [voicePref, setVoicePref] = useStoredFlag(VOICE_KEY);
  const voiceOn = voicePref && voice;
  const [speaking, setSpeaking] = useState(false);
  const [bookings, setBookings] = useState<MyBooking[]>(initialBookings);
  const [bookingsLoaded, setBookingsLoaded] = useState(true);
  const [confirmNew, setConfirmNew] = useState(false);
  const [clearing, setClearing] = useState(false);

  const [call, setCall] = useState(startCall);
  const [callState, setCallState] = useState<CallState>("idle");
  const [heard, setHeard] = useState("");
  const [callError, setCallError] = useState<string | null>(null);

  const speakerRef = useRef<Speaker | null>(null);
  const recRef = useRef<Recording | null>(null);
  const callRef = useRef(startCall);
  const voiceRef = useRef(false);
  useEffect(() => {
    voiceRef.current = voiceOn;
  }, [voiceOn]);
  const micOkRef = useRef(true);
  const orbRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef<HTMLSpanElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const stepFileRef = useRef<HTMLInputElement>(null);
  const stepForPhoto = useRef<{ id: string; step: number } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const attachKey = useRef(1);
  const bootRef = useRef(false);
  const warnedVoice = useRef(false);

  const speaker = useCallback(() => {
    if (!speakerRef.current) speakerRef.current = new Speaker(locale);
    return speakerRef.current;
  }, [locale]);

  const errorText = useCallback((code: string) => (code === "quota" ? t.quota : code === "rate_limited" ? t.rateLimited : code === "offline" ? t.offline : t.err), [t]);

  /* ───────────── bookings shown in cards ───────────── */
  const refreshBookings = useCallback(async () => {
    const res = await myBookings();
    if (res.ok) setBookings(res.bookings);
    setBookingsLoaded(true);
  }, []);

  /* ───────────── call mode ───────────── */
  const listenRef = useRef<() => void>(() => {});
  const sendRef = useRef<(input: SendInput) => void>(() => {});

  const setLevel = (v: number) => {
    orbRef.current?.style.setProperty("--lvl", v.toFixed(2));
    levelRef.current?.style.setProperty("--lvl", v.toFixed(2));
  };

  const listen = useCallback(async () => {
    if (!callRef.current || recRef.current) return;
    if (!voice || !micSupported()) {
      micOkRef.current = false;
      return setCallState("nomic");
    }
    setCallError(null);
    setCallState("listening");
    try {
      recRef.current = await startRecording({
        noSpeechMs: 12000,
        onLevel: setLevel,
        onEnd: async (audio, why) => {
          recRef.current = null;
          setLevel(0);
          if (!callRef.current) return;
          if (!audio) return setCallState("idle");
          setCallState("thinking");
          const res = await transcribe(audio, locale);
          if (!callRef.current) return;
          if (!res.ok) {
            setCallError(errorText(res.error));
            return setCallState("idle");
          }
          if (!res.text) {
            // Nothing intelligible: listen again once, then wait for a tap.
            if (why === "silence") return void listenRef.current();
            setCallError(t.nothingHeard);
            return setCallState("idle");
          }
          setHeard(res.text);
          sendRef.current({ text: res.text, via: "voice" });
        },
      });
      if (!callRef.current) recRef.current?.stop(false);
    } catch {
      micOkRef.current = false;
      setCallState("nomic");
    }
  }, [voice, locale, errorText, t.nothingHeard]);
  useEffect(() => {
    listenRef.current = () => void listen();
  }, [listen]);

  const afterReply = useCallback(() => {
    if (!callRef.current) return;
    if (micOkRef.current) void listen();
    else setCallState("nomic");
  }, [listen]);

  /* ───────────── sending ───────────── */
  const send = useCallback(
    (input: SendInput) => {
      const inCall = callRef.current;
      const aloud = voice && (inCall || voiceRef.current);
      const sp = speaker();
      if (aloud) sp.begin();
      else sp.stop();
      if (inCall) {
        setCallError(null);
        setCallState("thinking");
      }
      stickRef.current = true;
      let acted = false;
      void chat.send(
        { ...input, mode: inCall ? "call" : "chat" },
        {
          onDelta: (delta) => {
            if (aloud) sp.push(delta);
          },
          onPart: (part) => {
            acted = true;
            if (part.type === "booking") void refreshBookings();
          },
          onSettled: (result) => {
            if (acted) router.refresh();
            if (!result.ok && result.error && result.error !== "stopped" && callRef.current) setCallError(errorText(result.error));
            if (aloud && result.ok) return sp.end(); // afterReply runs when he has finished speaking
            if (aloud) sp.stop();
            if (callRef.current) {
              if (result.ok) afterReply();
              else setCallState(micOkRef.current ? "idle" : "nomic");
            }
          },
        },
      );
    },
    [voice, speaker, chat, refreshBookings, router, errorText, afterReply],
  );
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  // Speaker events
  useEffect(() => {
    const sp = speaker();
    sp.setLocale(locale);
    sp.onSpeaking = (on) => {
      setSpeaking(on);
      if (on && callRef.current) setCallState("speaking");
    };
    sp.onFinished = () => afterReply();
    sp.onUnavailable = (reason) => {
      if (warnedVoice.current) return;
      warnedVoice.current = true;
      toast(reason === "quota" ? t.voiceQuota : t.voiceDown, "error");
    };
  }, [speaker, locale, afterReply, toast, t.voiceQuota, t.voiceDown]);

  const beginCall = useCallback(
    async (fromTap: boolean) => {
      chat.stop();
      const sp = speaker();
      sp.stop();
      // Sound needs a tap first. After a tap (or when the browser already allows it) start listening straight away.
      const unlocked = await sp.unlock();
      if (callRef.current && (fromTap || unlocked)) void listen();
    },
    [chat, speaker, listen],
  );

  const openCall = () => {
    callRef.current = true;
    micOkRef.current = true;
    setCall(true);
    setHeard("");
    setCallError(null);
    setCallState("idle");
    void beginCall(true);
  };

  const closeCall = useCallback(() => {
    callRef.current = false;
    setCall(false);
    recRef.current?.stop(false);
    recRef.current = null;
    speaker().stop();
    setCallState("idle");
    if (startCall) router.replace(href("/fahim"), { scroll: false });
  }, [speaker, startCall, router, href]);

  const onOrb = useCallback(async () => {
    const sp = speaker();
    await sp.unlock();
    if (callState === "listening") return recRef.current?.stop(true);
    if (callState === "speaking") {
      sp.stop();
      return void listen();
    }
    if (callState === "thinking") return;
    void listen();
  }, [speaker, callState, listen]);

  /* ───────────── first load: queued message, quick actions, call ───────────── */
  useEffect(() => {
    if (bootRef.current) return;
    bootRef.current = true;
    try {
      voiceRef.current = voice && localStorage.getItem(VOICE_KEY) === "1";
    } catch {}
    const queued = takeQueued();
    if (queued) send({ text: queued.text, imageIds: queued.imageIds, via: "action" });
    else if (ask === "fault") {
      send({ text: t.faultMsg, via: "action" });
      router.replace(href("/fahim"), { scroll: false });
    } else if (startCall) void beginCall(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      callRef.current = false;
      recRef.current?.stop(false);
      speakerRef.current?.stop();
    },
    [],
  );

  /* ───────────── scrolling ───────────── */
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, mic, attachments.length]);

  /* ───────────── composer ───────────── */
  const uploading = attachments.some((a) => !a.id);
  const canSend = !busy && !uploading && (text.trim().length > 0 || attachments.length > 0);

  const submit = () => {
    if (!canSend) return;
    const imageIds = attachments.map((a) => a.id).filter((x): x is string => !!x);
    send({ text: text.trim() || t.photoQ, imageIds, via: "text" });
    attachments.forEach((a) => URL.revokeObjectURL(a.url));
    setAttachments([]);
    setText("");
    if (inputRef.current) inputRef.current.style.height = "auto";
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    for (const file of [...files].slice(0, 3 - attachments.length)) {
      const key = attachKey.current++;
      const url = URL.createObjectURL(file);
      setAttachments((list) => [...list, { key, url, id: null }]);
      try {
        const id = await uploadPhoto(file, "chat");
        setAttachments((list) => list.map((a) => (a.key === key ? { ...a, id } : a)));
      } catch {
        setAttachments((list) => list.filter((a) => a.key !== key));
        URL.revokeObjectURL(url);
        toast(t.photoFail, "error");
      }
    }
    if (fileRef.current) fileRef.current.value = "";
    inputRef.current?.focus();
  }

  async function stepPhoto(files: FileList | null) {
    const target = stepForPhoto.current;
    const file = files?.[0];
    if (stepFileRef.current) stepFileRef.current.value = "";
    if (!target || !file) return;
    toast(t.photoSending);
    try {
      const id = await uploadPhoto(file, "chat");
      send({ text: f(t.stepPhotoMsg, { a: target.step }), imageIds: [id], via: "action", step: { id: target.id, answer: "photo" } });
    } catch {
      toast(t.photoFail, "error");
    }
  }

  const toggleVoice = async () => {
    const next = !voiceOn;
    if (next && !voice) return toast(t.voiceDown, "error");
    setVoicePref(next);
    voiceRef.current = next;
    if (next) await speaker().unlock();
    else speaker().stop();
    toast(next ? t.voiceOnHint : t.voiceOffHint);
  };

  const startMic = async () => {
    if (busy || mic !== "off") return;
    if (!voice || !micSupported()) return toast(t.noMic, "error");
    const sp = speaker();
    sp.stop();
    void sp.unlock();
    try {
      setMic("recording");
      recRef.current = await startRecording({
        noSpeechMs: 7000,
        onLevel: setLevel,
        onEnd: async (audio, why) => {
          recRef.current = null;
          setLevel(0);
          if (!audio) {
            setMic("off");
            if (why === "nospeech") toast(t.nothingHeard, "error");
            return;
          }
          setMic("transcribing");
          const res = await transcribe(audio, locale);
          setMic("off");
          if (!res.ok) return toast(errorText(res.error), "error");
          if (!res.text) return toast(t.nothingHeard, "error");
          // Speaking to Fahim turns his voice on, as on a phone call.
          if (!voiceRef.current) {
            voiceRef.current = true;
            setVoicePref(true);
          }
          send({ text: res.text, via: "voice" });
        },
      });
    } catch (err) {
      setMic("off");
      toast((err as DOMException)?.name === "NotAllowedError" ? t.micBlocked : t.noMic, "error");
    }
  };

  const startNewChat = async () => {
    setClearing(true);
    speaker().stop();
    const res = await newChat();
    setClearing(false);
    setConfirmNew(false);
    if (!res.ok) return toast(t.actionFailed, "error");
    chat.reset();
  };

  /* ───────────── derived ───────────── */
  const lastAssistant = useMemo(() => [...messages].reverse().find((m) => m.role === "assistant"), [messages]);
  const lastId = messages[messages.length - 1]?.id;
  const onboarding = messages[0]?.via === "onboarding";
  const chips = kind === "owner" ? t.cO : t.cG;
  const status = mic === "recording" ? t.listening : speaking ? t.speaking : busy ? t.thinking : t.online;
  const mood = mic === "recording" ? "listening" : speaking ? "speaking" : busy ? "thinking" : "idle";
  const callReply = callState === "thinking" && !lastAssistant?.pending ? "" : (lastAssistant?.text ?? "");

  return (
    <div className="flex h-dvh flex-col bg-snow">
      {/* Header */}
      <header className="z-10 border-b border-fog/70 bg-snow/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-3xl xl:max-w-4xl min-[112.5rem]:max-w-5xl items-center gap-2 px-3 pt-safe lg:px-6">
          <Link href={href("/")} aria-label={t.back} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-mist lg:hidden">
            <ArrowLeft className="flip-rtl size-5" aria-hidden />
          </Link>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper">
            <FahimFace className="size-6" mood={mood} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium leading-tight">{t.appName}</p>
            <p className="flex items-center gap-1.5 truncate text-xs text-stone" aria-live="polite">
              <span className={cn("size-1.5 shrink-0 rounded-full", mic === "recording" ? "bg-signal" : "bg-ink")} aria-hidden />
              {status}
            </p>
          </div>
          <IconButton label={t.human} variant="soft" onClick={() => handoff.open()}>
            <Headset className="size-5" aria-hidden />
          </IconButton>
          <IconButton label={voiceOn ? t.voiceOnHint : t.voiceOffHint} variant={voiceOn ? "active" : "soft"} aria-pressed={voiceOn} onClick={toggleVoice} data-testid="voice-toggle">
            {voiceOn ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
          </IconButton>
          <IconButton label={t.callStart} variant="soft" onClick={openCall} data-testid="call-open">
            <PhoneCall className="size-5" aria-hidden />
          </IconButton>
          <IconButton label={t.newChat} variant="soft" onClick={() => setConfirmNew(true)} disabled={!messages.length}>
            <SquarePen className="size-5" aria-hidden />
          </IconButton>
        </div>
      </header>

      {/* Conversation */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex w-full max-w-3xl xl:max-w-4xl min-[112.5rem]:max-w-5xl flex-col gap-3 px-3 py-4 lg:px-6" role="log" aria-live="polite" aria-relevant="additions">
          {!onboarding && (
            <Bubble role="assistant">
              <p className="whitespace-pre-wrap">{f(t.hello, { n: name || t.guest })}</p>
            </Bubble>
          )}
          <p className="mx-auto max-w-sm px-4 text-center text-xs leading-relaxed text-stone">{t.disc}</p>

          {messages.map((m) => {
            const images = m.parts.filter((p) => p.type === "image");
            const cards = m.parts.filter((p) => p.type !== "image");
            if (m.role === "user") {
              return (
                <Bubble key={m.id} role="user">
                  {images.length > 0 && (
                    <span className={cn("mb-2 grid gap-1.5", images.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
                      {images.map((p) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={p.fileId} src={`/api/files/${p.fileId}`} alt={t.photoAlt} className="max-h-60 w-full rounded-2xl object-cover" loading="lazy" />
                      ))}
                    </span>
                  )}
                  <span className="whitespace-pre-wrap" dir="auto">
                    {m.text}
                  </span>
                </Bubble>
              );
            }
            return (
              <div key={m.id} className="flex flex-col items-start gap-2" data-role="assistant">
                {m.error ? (
                  <div className="max-w-[88%] rounded-3xl rounded-es-lg border border-signal/30 bg-signal-soft px-4 py-3 text-[0.9375rem] leading-relaxed" role="alert">
                    <p>{errorText(m.error)}</p>
                    {m.error === "quota" ? (
                      <Button size="sm" variant="danger" className="mt-3" onClick={() => handoff.open()}>
                        {t.talkAdvisor}
                      </Button>
                    ) : null}
                  </div>
                ) : m.text ? (
                  <Bubble role="assistant">
                    <span className="whitespace-pre-wrap" dir="auto">
                      {m.text}
                    </span>
                    {m.pending ? <span className="ms-1 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-ink" aria-hidden /> : null}
                  </Bubble>
                ) : m.pending ? (
                  <Bubble role="assistant">
                    <span className="flex h-6 items-center gap-1.5" aria-label={t.thinking}>
                      {[0, 1, 2].map((i) => (
                        <span key={i} className="size-2 animate-dot rounded-full bg-ash" style={{ animationDelay: `${i * 160}ms` }} />
                      ))}
                    </span>
                  </Bubble>
                ) : null}
                {cards.length > 0 && (
                  <div className="flex w-full max-w-[26rem] flex-col items-start gap-2">
                    {cards.map((p, i) => {
                      if (p.type === "step")
                        return (
                          <StepCard
                            key={p.id}
                            part={p}
                            active={m.id === lastId && !busy}
                            onAnswer={(answer) => {
                              if (answer === "photo") {
                                stepForPhoto.current = { id: p.id, step: p.step };
                                return stepFileRef.current?.click();
                              }
                              send({ text: f(answer === "fixed" ? t.stepDoneMsg : t.stepFailMsg, { a: p.step }), via: "action", step: { id: p.id, answer } });
                            }}
                          />
                        );
                      if (p.type === "booking") {
                        const b = bookings.find((x) => x.id === p.bookingId);
                        return <BookingCard key={p.bookingId} booking={b ?? (bookingsLoaded && !m.pending ? null : undefined)} placeName={b ? (placeNames[b.placeId] ?? null) : null} modelName={b?.modelId ? (modelNames[b.modelId] ?? null) : null} />;
                      }
                      if (p.type === "handoff") return <HandoffCard key={p.handoffId} part={p} onOpen={() => handoff.open(p.handoffId)} />;
                      if (p.type === "note") return <NoteChip key={`${p.key}-${i}`} part={p} />;
                      return null;
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-fog/70 bg-snow">
        <div className="mx-auto w-full max-w-3xl xl:max-w-4xl min-[112.5rem]:max-w-5xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:px-6">
          {mic === "off" && !text && !attachments.length && !busy ? (
            <div className="no-scrollbar -mx-3 mb-2 flex gap-2 overflow-x-auto px-3 lg:-mx-6 lg:px-6">
              {chips.map((c) => (
                <button key={c} type="button" onClick={() => send({ text: c, via: "action" })} className="h-9 shrink-0 rounded-full border border-fog bg-paper px-3.5 text-sm font-medium text-graphite transition-colors hover:border-ash">
                  {c}
                </button>
              ))}
            </div>
          ) : null}

          {attachments.length > 0 && (
            <div className="mb-2 flex gap-2">
              {attachments.map((a) => (
                <div key={a.key} className="relative size-16 overflow-hidden rounded-2xl bg-mist" data-testid="attachment" data-ready={!!a.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.url} alt="" className="size-full object-cover" />
                  {!a.id ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-ink/40 text-paper">
                      <Spinner />
                    </span>
                  ) : null}
                  <button
                    type="button"
                    aria-label={t.photoRemove}
                    onClick={() => {
                      URL.revokeObjectURL(a.url);
                      setAttachments((list) => list.filter((x) => x.key !== a.key));
                    }}
                    className="absolute end-1 top-1 flex size-5 items-center justify-center rounded-full bg-ink/80 text-paper"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          )}

          {mic !== "off" ? (
            <div className="flex h-14 items-center gap-3 rounded-full border border-ink bg-paper ps-5 pe-1.5" data-testid="recording" data-state={mic}>
              {mic === "recording" ? (
                <>
                  <span className="relative flex size-3 shrink-0">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal opacity-60" />
                    <span className="relative inline-flex size-3 rounded-full bg-signal" />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{t.listening}</span>
                  <span ref={levelRef} className="hidden h-6 items-center gap-0.5 sm:flex" style={{ "--lvl": 0 } as React.CSSProperties} aria-hidden>
                    {[0.5, 0.9, 0.7, 1, 0.6].map((k, i) => (
                      <span key={i} className="w-1 rounded-full bg-ink transition-[height] duration-100" style={{ height: `calc(20% + var(--lvl) * ${k * 80}%)` }} />
                    ))}
                  </span>
                  <IconButton label={t.recCancel} variant="soft" onClick={() => recRef.current?.stop(false)}>
                    <X className="size-5" aria-hidden />
                  </IconButton>
                  <IconButton label={t.micStop} variant="solid" onClick={() => recRef.current?.stop(true)} data-testid="mic-stop">
                    <Check className="size-5" aria-hidden />
                  </IconButton>
                </>
              ) : (
                <>
                  <Spinner />
                  <span className="min-w-0 flex-1 truncate text-stone">{t.transcribing}</span>
                </>
              )}
            </div>
          ) : (
            <form action={submit} className="flex items-end gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={attachments.length >= 3} aria-label={t.attach} className="flex size-12 shrink-0 items-center justify-center rounded-full border border-fog bg-paper transition-colors hover:border-ash disabled:opacity-40">
                <Camera className="size-5" aria-hidden />
              </button>
              <div className="flex min-h-12 min-w-0 flex-1 items-end rounded-[1.5rem] border border-fog bg-paper ps-4 pe-1.5 transition-colors focus-within:border-ink">
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 132)}px`;
                  }}
                  onKeyDown={onKey}
                  rows={1}
                  maxLength={2000}
                  placeholder={t.ph}
                  aria-label={t.ph}
                  enterKeyHint="send"
                  dir="auto"
                  className="max-h-[8.25rem] min-w-0 flex-1 resize-none self-center bg-transparent py-3 text-base leading-6 outline-none placeholder:text-ash"
                />
              </div>
              {busy ? (
                <button type="button" onClick={chat.stop} aria-label={t.stopGen} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-paper">
                  <Square className="size-4 fill-current" aria-hidden />
                </button>
              ) : text.trim() || attachments.length ? (
                <button type="submit" disabled={!canSend} aria-label={t.send} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-paper transition-opacity disabled:opacity-40" data-testid="send">
                  <ArrowUp className="size-5" aria-hidden />
                </button>
              ) : (
                <button type="button" onClick={() => void startMic()} aria-label={t.micStart} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-paper" data-testid="mic">
                  <Mic className="size-5" aria-hidden />
                </button>
              )}
            </form>
          )}
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => void addPhotos(e.target.files)} data-testid="chat-photo" />
          <input ref={stepFileRef} type="file" accept="image/*" hidden onChange={(e) => void stepPhoto(e.target.files)} data-testid="step-photo" />
        </div>
      </div>

      {call ? <CallOverlay state={callState} reply={callReply} heard={heard} error={callError} orbRef={orbRef} onOrb={() => void onOrb()} onEnd={closeCall} onMinimise={closeCall} onType={(v) => send({ text: v, via: "text" })} /> : null}

      <Sheet open={confirmNew} onOpenChange={setConfirmNew} title={t.newChat} description={t.newChatQ}>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" onClick={() => setConfirmNew(false)}>
            {t.cancelAction}
          </Button>
          <Button onClick={() => void startNewChat()} loading={clearing}>
            {t.newChatYes}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return (
    <div className={cn("flex", role === "user" ? "justify-end" : "justify-start")} data-role={role}>
      <div className={cn("max-w-[88%] px-4 py-3 text-base leading-relaxed sm:max-w-[80%]", role === "user" ? "rounded-3xl rounded-ee-lg bg-ink text-paper" : "rounded-3xl rounded-es-lg border border-fog bg-paper")}>{children}</div>
    </div>
  );
}
