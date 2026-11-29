"use client";

import {
  ConnectionState,
  type LocalTrackPublication,
  type RemoteTrack,
  Room,
  RoomEvent,
  Track,
} from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { hangUp } from "@/lib/chat/store";
import { cn } from "@/lib/utils";
import { RoundButton } from "./RoundButton";
import { HangUpIcon, MicIcon, MicOffIcon, PauseIcon, VideoIcon, VideoOffIcon } from "./icons";

/** Why the browser refused the microphone or camera, in words the visitor can act on. */
function mediaError(e: unknown, video: boolean): string {
  const name = e instanceof Error ? e.name : "";
  const what = video ? "camera and microphone" : "microphone";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return `Your browser blocked the ${what}. Allow it in the address bar, then hang up and call again.`;
  }
  if (name === "NotFoundError") return `No ${video ? "camera or microphone" : "microphone"} found on this device.`;
  if (name === "NotReadableError") return `Another app is using your ${what}.`;
  return `Couldn't start your ${what}.`;
}

/**
 * On the call: the gym's video (or a voice-call card), my camera in the corner, mute / camera / hang up. While the gym
 * has me on hold, a "You're on hold" card covers it; I stay in the room.
 */
export function LiveCall({
  join,
  video,
  name,
  answeredAt,
  onHold,
  full,
}: {
  join: { url: string; token: string };
  video: boolean;
  name: string;
  answeredAt: string | null;
  onHold: boolean;
  full: boolean;
}) {
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const audioHost = useRef<HTMLDivElement>(null);
  const roomRef = useRef<Room | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(!video);
  const [remoteHere, setRemoteHere] = useState(false);
  const [remoteVideoOn, setRemoteVideoOn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  useEffect(() => {
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    let leaving = false;

    const attach = (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Video && remoteVideo.current) {
        track.attach(remoteVideo.current);
        setRemoteVideoOn(true);
      } else if (track.kind === Track.Kind.Audio) {
        const el = track.attach();
        audioHost.current?.appendChild(el);
      }
    };
    const refreshRemote = () => setRemoteHere(room.remoteParticipants.size > 0);

    room
      .on(RoomEvent.TrackSubscribed, (track) => attach(track))
      .on(RoomEvent.TrackUnsubscribed, (track) => {
        if (track.kind === Track.Kind.Video) {
          if (remoteVideo.current) track.detach(remoteVideo.current);
          setRemoteVideoOn(false);
        } else {
          track.detach().forEach((el) => el.remove());
        }
      })
      .on(RoomEvent.TrackMuted, (pub, participant) => {
        if (!participant.isLocal && pub.kind === Track.Kind.Video) setRemoteVideoOn(false);
      })
      .on(RoomEvent.TrackUnmuted, (pub, participant) => {
        if (!participant.isLocal && pub.kind === Track.Kind.Video) setRemoteVideoOn(true);
      })
      .on(RoomEvent.ParticipantConnected, refreshRemote)
      .on(RoomEvent.ParticipantDisconnected, refreshRemote)
      .on(RoomEvent.LocalTrackPublished, (pub: LocalTrackPublication) => {
        if (pub.kind === Track.Kind.Video && pub.track && localVideo.current) pub.track.attach(localVideo.current);
      })
      .on(RoomEvent.ConnectionStateChanged, (s) => setReconnecting(s === ConnectionState.Reconnecting))
      .on(RoomEvent.Disconnected, () => {
        if (!leaving) void hangUp("The call dropped.");
      });

    void (async () => {
      try {
        await room.connect(join.url, join.token);
        refreshRemote();
        room.remoteParticipants.forEach((p) =>
          p.trackPublications.forEach((pub) => pub.track && pub.isSubscribed && attach(pub.track as RemoteTrack)),
        );
      } catch {
        setProblem("Couldn't connect the call. Check your connection.");
        return;
      }
      try {
        await room.localParticipant.setMicrophoneEnabled(true);
        if (video) await room.localParticipant.setCameraEnabled(true);
      } catch (e) {
        setProblem(mediaError(e, video));
        setCameraOff(true);
      }
      // Browsers may hold audio until a click; the answer / call click usually counts.
      void room.startAudio().catch(() => {});
    })();

    return () => {
      leaving = true;
      void room.disconnect();
      roomRef.current = null;
    };
  }, [join.url, join.token, video]);

  const toggleMute = async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setMicrophoneEnabled(muted);
      setMuted(!muted);
    } catch (e) {
      setProblem(mediaError(e, false));
    }
  };

  const toggleCamera = async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setCameraEnabled(cameraOff);
      setCameraOff(!cameraOff);
    } catch (e) {
      setProblem(mediaError(e, true));
    }
  };

  return (
    <div className={cn("relative flex flex-col", full && "min-h-0 flex-1")}>
      <div ref={audioHost} className="hidden" />
      {video ? (
        <div className="relative min-h-0 flex-1 bg-black">
          <video ref={remoteVideo} autoPlay playsInline className={cn("size-full object-cover", !remoteVideoOn && "invisible")} />
          {!remoteVideoOn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
              <span className="flex size-20 items-center justify-center rounded-full bg-primary text-2xl font-bold">
                {name.trim().charAt(0).toUpperCase() || "B"}
              </span>
              <p className="mt-2 font-semibold">{name}</p>
              <p className="text-[13px] text-white/65">{remoteHere ? "Camera off" : "Waiting for them to join…"}</p>
            </div>
          )}
          <video
            ref={localVideo}
            autoPlay
            playsInline
            muted
            className={cn(
              "absolute right-3 bottom-3 aspect-[3/4] w-24 rounded-card bg-ink object-cover shadow-lg ring-1 ring-white/20 [transform:scaleX(-1)]",
              cameraOff && "invisible",
            )}
          />
          {onHold && <OnHold />}
        </div>
      ) : (
        <div className="relative flex flex-col items-center gap-1 px-6 pt-5 pb-2 text-center">
          <p className="text-[16px] font-semibold">{name}</p>
          <p className="text-[13px] text-white/65">
            {remoteHere ? <Timer since={answeredAt} /> : "Waiting for them to join…"}
          </p>
          {onHold && <OnHold compact />}
        </div>
      )}

      {(problem || reconnecting) && (
        <p className="bg-amber-500/15 px-4 py-2 text-center text-[12.5px] text-amber-200">
          {reconnecting ? "Reconnecting…" : problem}
        </p>
      )}

      <div className="flex items-center justify-center gap-4 px-4 pt-3 pb-5">
        <RoundButton label={muted ? "Unmute" : "Mute"} tone="plain" active={muted} onClick={() => void toggleMute()}>
          {muted ? <MicOffIcon className="size-6" /> : <MicIcon className="size-6" />}
        </RoundButton>
        {video && (
          <RoundButton
            label={cameraOff ? "Turn camera on" : "Turn camera off"}
            tone="plain"
            active={cameraOff}
            onClick={() => void toggleCamera()}
          >
            {cameraOff ? <VideoOffIcon className="size-6" /> : <VideoIcon className="size-6" />}
          </RoundButton>
        )}
        <RoundButton label="Hang up" tone="danger" onClick={() => void hangUp()}>
          <HangUpIcon className="size-6" />
        </RoundButton>
      </div>
    </div>
  );
}

/** Over the gym's side of the call while they have me on hold. */
function OnHold({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="status"
      className={cn(
        "absolute inset-0 flex items-center justify-center bg-ink/90 px-6 text-center backdrop-blur-sm",
        compact ? "gap-3" : "flex-col gap-1.5",
      )}
    >
      <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-white/12", compact ? "size-8" : "size-10")}>
        <PauseIcon className="size-4" />
      </span>
      <div className={cn(compact && "text-left")}>
        <p className="text-[14.5px] font-semibold">You&apos;re on hold</p>
        <p className="text-[12.5px] text-white/65">We&apos;ll be right back.</p>
      </div>
    </div>
  );
}

/** m:ss since the call was answered. */
function Timer({ since }: { since: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const start = since ? new Date(since).getTime() : now;
  const seconds = Math.max(0, Math.floor((now - start) / 1000));
  return <>{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}</>;
}
