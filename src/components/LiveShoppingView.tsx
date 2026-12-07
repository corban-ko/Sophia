import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  CameraOff,
  Clock,
  Flame,
  FlipHorizontal2,
  Gavel,
  Heart,
  MessageCircle,
  Mic,
  MicOff,
  MonitorUp,
  Play,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  StopCircle,
  Store,
  SwitchCamera,
  ThumbsUp,
  Users,
  Video,
} from 'lucide-react';
import { formatNaira } from '../data/mockSophiaData';
import { subscribeToLiveRoomMessages } from '../services/sophiaLiveChatService';
import {
  AccountType,
  LiveChatMessage,
  LiveRoom,
  ProductClip,
  ReplayHighlight,
  UserAccountProfile,
  Vendor,
} from '../types/sophia';
import { MediaFrame } from './MediaFrame';
import { VendorBadgePill } from './VendorBadgePill';

interface FloatingReaction {
  id: number;
  label: string;
  xOffset: number;
}

interface LiveShoppingViewProps {
  rooms: LiveRoom[];
  replays: ReplayHighlight[];
  vendors: Vendor[];
  clips: ProductClip[];
  newSellerLimitNaira?: number;
  currentUserProfile: UserAccountProfile | null;
  userVendorStore: Vendor | null;
  initialOpenHostStudio?: boolean;
  onConsumedOpenHostStudio?: () => void;
  onPlaceLiveBid: (roomId: string, bidNaira: number) => void;
  onPostLiveChat: (roomId: string, text: string) => void;
  onBuyPinnedItem: (clipId: string, priceNaira: number) => void;
  onOpenReplayClip: (clipId: string) => void;
  onOpenVendorCommunity: (vendorId: string) => void;
  onOpenProfile?: (vendorId: string) => void;
  onOpenVendorChat?: (vendorId: string, clip?: ProductClip) => void;
  onStartLiveRoom: (
    title: string,
    vendorId: string,
    clipId: string,
    sponsorName: string
  ) => Promise<string | null> | void;
  onEndLiveRoom?: (roomId: string) => Promise<void> | void;
  onSwitchPinnedClip?: (roomId: string, clip: ProductClip) => Promise<void> | void;
  onOpenAuthModal?: (role: AccountType, forceSetup?: boolean) => void;
}

const formatElapsed = (sec: number): string => {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(rem).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
};

export const LiveShoppingView: React.FC<LiveShoppingViewProps> = ({
  rooms,
  replays,
  vendors,
  clips,
  newSellerLimitNaira,
  currentUserProfile,
  userVendorStore,
  initialOpenHostStudio,
  onConsumedOpenHostStudio,
  onPlaceLiveBid,
  onPostLiveChat,
  onBuyPinnedItem,
  onOpenReplayClip,
  onOpenVendorCommunity,
  onOpenProfile,
  onOpenVendorChat,
  onStartLiveRoom,
  onEndLiveRoom,
  onSwitchPinnedClip,
  onOpenAuthModal,
}) => {
  const [selectedRoomId, setSelectedRoomId] = useState(rooms[0]?.id || '');
  const [chatInput, setChatInput] = useState('');
  const [customBid, setCustomBid] = useState('');
  const [showHostForm, setShowHostForm] = useState(false);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomVendorId, setNewRoomVendorId] = useState(
    userVendorStore?.id || vendors[0]?.id || ''
  );
  const [newRoomClipId, setNewRoomClipId] = useState(clips[0]?.id || '');
  const [newRoomSponsor, setNewRoomSponsor] = useState('Paystack Escrow');
  const [startingLive, setStartingLive] = useState(false);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [liveMessagesMap, setLiveMessagesMap] = useState<Record<string, LiveChatMessage[]>>({});

  // YouTube Live-style Camera & Studio States
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [camEnabled, setCamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrorPreview, setMirrorPreview] = useState(true);
  const [videoQuality, setVideoQuality] = useState<'720p' | '1080p' | '480p'>('720p');
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const stageVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const activeRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];
  const hostVendor = vendors.find((v) => v.id === activeRoom?.vendorId);
  const isHostOfActiveRoom = Boolean(
    activeRoom &&
      currentUserProfile &&
      activeRoom.ownerUid &&
      activeRoom.ownerUid === currentUserProfile.uid
  );

  const activeRoomMessages =
    activeRoom && activeRoom.ownerUid && liveMessagesMap[activeRoom.id]
      ? liveMessagesMap[activeRoom.id]
      : activeRoom?.chatMessages || [];

  const refreshCameraList = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      setAvailableCameras(cams);
    } catch {
      // ignore enumeration issues
    }
  }, []);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraStream(null);
    setIsScreenSharing(false);
    setMicLevel(0);
  }, []);

  const startCameraPreview = useCallback(
    async (opts?: {
      facing?: 'user' | 'environment';
      deviceId?: string;
      quality?: '720p' | '1080p' | '480p';
    }) => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Your browser does not support live camera access. Please use Chrome, Safari, or Edge over HTTPS.'
        );
        return false;
      }

      setCameraLoading(true);
      const targetFacing = opts?.facing ?? facingMode;
      const targetDevice = opts?.deviceId ?? selectedDeviceId;
      const targetQuality = opts?.quality ?? videoQuality;

      const dims =
        targetQuality === '1080p'
          ? { width: { ideal: 1920 }, height: { ideal: 1080 } }
          : targetQuality === '480p'
          ? { width: { ideal: 854 }, height: { ideal: 480 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } };

      const videoConstraints: MediaTrackConstraints = targetDevice
        ? { deviceId: { exact: targetDevice }, ...dims }
        : { facingMode: { ideal: targetFacing }, ...dims };

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
        } catch {
          // Fallback to video-only if microphone permission or device fails
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: false,
          });
        }

        streamRef.current = stream;
        setCameraStream(stream);
        setIsScreenSharing(false);
        setCamEnabled(true);
        setMicEnabled(stream.getAudioTracks().length > 0);
        await refreshCameraList();
        return true;
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Camera access was blocked. Allow camera & mic in your browser address bar, then click Retry Camera.'
            : err instanceof DOMException && err.name === 'NotFoundError'
            ? 'No camera was found on this device. Connect a webcam or switch devices.'
            : 'Could not start camera preview. Check that another app is not using your camera, then retry.';
        setCameraError(msg);
        setCameraStream(null);
        return false;
      } finally {
        setCameraLoading(false);
      }
    },
    [facingMode, selectedDeviceId, videoQuality, refreshCameraList]
  );

  const startScreenShare = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setCameraError('Screen sharing is not supported in this browser.');
      return;
    }
    setCameraError(null);
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });

      // Preserve microphone audio track if we had one
      const existingAudioTracks = streamRef.current?.getAudioTracks() || [];
      existingAudioTracks.forEach((t) => displayStream.addTrack(t.clone()));

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const [screenTrack] = displayStream.getVideoTracks();
      if (screenTrack) {
        screenTrack.onended = () => {
          setIsScreenSharing(false);
          void startCameraPreview();
        };
      }

      streamRef.current = displayStream;
      setCameraStream(displayStream);
      setIsScreenSharing(true);
      setCamEnabled(true);
      setMirrorPreview(false);
    } catch {
      // User cancelled screen picker — keep existing stream
    }
  };

  useEffect(() => {
    if (initialOpenHostStudio) {
      setShowHostForm(true);
      onConsumedOpenHostStudio?.();
    }
  }, [initialOpenHostStudio, onConsumedOpenHostStudio]);

  useEffect(() => {
    if (userVendorStore) {
      setNewRoomVendorId(userVendorStore.id);
      const ownedClip = clips.find((c) => c.vendorId === userVendorStore.id);
      if (ownedClip) setNewRoomClipId(ownedClip.id);
    }
  }, [userVendorStore, clips]);

  // Auto-open camera preview when Vendor opens YouTube Live Studio setup
  useEffect(() => {
    if (showHostForm && userVendorStore && !streamRef.current && !cameraLoading) {
      void startCameraPreview();
    }
  }, [showHostForm, userVendorStore, cameraLoading, startCameraPreview]);

  useEffect(() => {
    if (!activeRoom || !activeRoom.ownerUid) return;
    const unsub = subscribeToLiveRoomMessages(activeRoom.id, (msgs) => {
      setLiveMessagesMap((prev) => ({ ...prev, [activeRoom.id]: msgs }));
    });
    return () => unsub();
  }, [activeRoom?.id, activeRoom?.ownerUid]);

  // Attach active MediaStream reliably to both Pre-Live Viewfinder and Live Broadcast Stage
  const attachStreamToVideo = useCallback(
    (el: HTMLVideoElement | null) => {
      if (!el || !cameraStream) return;
      if (el.srcObject !== cameraStream) {
        el.srcObject = cameraStream;
      }
      void el.play().catch(() => {
        // Ignore autoplay promise interruptions
      });
    },
    [cameraStream]
  );

  useEffect(() => {
    attachStreamToVideo(previewVideoRef.current);
    attachStreamToVideo(stageVideoRef.current);
  }, [attachStreamToVideo, showHostForm, activeRoom?.id, camEnabled, isHostOfActiveRoom]);

  // Live Audio Level Meter (like YouTube Live Studio audio bar)
  useEffect(() => {
    if (!cameraStream || !micEnabled) {
      setMicLevel(0);
      return;
    }
    const audioTracks = cameraStream.getAudioTracks();
    if (audioTracks.length === 0) {
      setMicLevel(0);
      return;
    }

    let rafId = 0;
    let audioCtx: AudioContext | null = null;
    try {
      const AudioContextCtor = window.AudioContext;
      if (!AudioContextCtor) return;
      audioCtx = new AudioContextCtor();
      const source = audioCtx.createMediaStreamSource(cameraStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const avg = sum / data.length;
        setMicLevel(Math.min(100, Math.round((avg / 90) * 100)));
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    } catch {
      setMicLevel(0);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
    };
  }, [cameraStream, micEnabled]);

  // Elapsed Broadcast Timer while host is live
  useEffect(() => {
    if (!isHostOfActiveRoom || !activeRoom?.isLive) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isHostOfActiveRoom, activeRoom?.id, activeRoom?.isLive]);

  // Cleanup camera tracks on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const toggleCamTrack = () => {
    if (!cameraStream) {
      void startCameraPreview();
      return;
    }
    const next = !camEnabled;
    cameraStream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCamEnabled(next);
  };

  const toggleMicTrack = () => {
    if (!cameraStream) return;
    const next = !micEnabled;
    cameraStream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    setSelectedDeviceId('');
    setMirrorPreview(nextFacing === 'user');
    void startCameraPreview({ facing: nextFacing, deviceId: '' });
  };

  const handleSelectCameraDevice = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    void startCameraPreview({ deviceId });
  };

  const handleChangeQuality = (q: '720p' | '1080p' | '480p') => {
    setVideoQuality(q);
    if (cameraStream && !isScreenSharing) {
      void startCameraPreview({ quality: q });
    }
  };

  const triggerReaction = (label: string) => {
    const id = Date.now() + Math.random();
    const xOffset = Math.round((Math.random() - 0.5) * 60);
    setReactions((prev) => [...prev, { id, label, xOffset }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 1200);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeRoom) return;
    onPostLiveChat(activeRoom.id, chatInput.trim());
    setChatInput('');
  };

  const handleCustomBidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    const parsed = Number(customBid.replace(/[^0-9]/g, ''));
    if (!parsed || parsed <= activeRoom.pinnedItem.currentBidNaira) return;
    onPlaceLiveBid(activeRoom.id, parsed);
    triggerReaction('Bid!');
    setCustomBid('');
  };

  const handleCreateLive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomTitle.trim() || startingLive) return;
    setStartingLive(true);
    try {
      // Ensure camera is active if vendor hadn't started preview yet
      if (!streamRef.current) {
        await startCameraPreview();
      }
      const createdId = await onStartLiveRoom(
        newRoomTitle.trim(),
        newRoomVendorId,
        newRoomClipId,
        newRoomSponsor
      );
      if (typeof createdId === 'string' && createdId) {
        setSelectedRoomId(createdId);
      }
      setElapsedSec(0);
      setNewRoomTitle('');
      setShowHostForm(false);
    } finally {
      setStartingLive(false);
    }
  };

  const vendorOwnedClips = userVendorStore
    ? clips.filter((c) => c.vendorId === userVendorStore.id)
    : [];
  const selectableClips = vendorOwnedClips.length > 0 ? vendorOwnedClips : clips;
  const hostHasLiveStream = Boolean(isHostOfActiveRoom && cameraStream);

  return (
    <section className="space-y-8">
      {/* Header & Host Live Studio CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E7E5E0] dark:border-[#2B2B27]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F5F4F0]">
            Live Shopping Party &amp; Camera Studio
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9C988E] mt-1">
            Go live with your camera like YouTube Live, pin products on screen, and sell in real time!
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => {
            if (showHostForm && !isHostOfActiveRoom) {
              stopCameraStream();
            }
            setShowHostForm((v) => !v);
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Video className="w-4 h-4" />
          <span>{showHostForm ? 'Close Live Studio' : 'Go Live with Camera'}</span>
        </motion.button>
      </div>

      {/* YOUTUBE LIVE-STYLE PRE-BROADCAST CAMERA STUDIO */}
      {showHostForm && (
        !userVendorStore ? (
          <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#D97706] text-white flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                  Sign in with a Vendor Shop to Go Live
                </h2>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E] mt-0.5">
                  Create or switch to your vendor shop to unlock the live camera studio, pin products, and take bids!
                </p>
              </div>
            </div>
            {onOpenAuthModal && (
              <button
                type="button"
                onClick={() => onOpenAuthModal('vendor', Boolean(currentUserProfile))}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                {currentUserProfile ? 'Create My Vendor Shop' : 'Vendor Login / Create Shop'}
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] dark:border-[#252521] pb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center">
                  <Radio className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#141413] dark:text-[#F5F4F0]">
                    YouTube-Style Live Camera Studio
                  </h2>
                  <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                    Check your camera framing, mic level, and pinned item before going live as{' '}
                    <strong className="text-[#141413] dark:text-[#F5F4F0]">{userVendorStore.name}</strong>.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Stream video resolution"
                  value={videoQuality}
                  onChange={(e) =>
                    handleChangeQuality(e.target.value as '720p' | '1080p' | '480p')
                  }
                  className="min-h-[36px] px-2.5 py-1 text-xs font-semibold border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                >
                  <option value="1080p">1080p HD</option>
                  <option value="720p">720p HD</option>
                  <option value="480p">480p Data Saver</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Live Camera Viewfinder + Studio Hardware Controls */}
              <div className="lg:col-span-7 space-y-3">
                <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#141413] border border-[#2B2B27]">
                  {cameraStream && camEnabled ? (
                    <video
                      ref={(el) => {
                        previewVideoRef.current = el;
                        attachStreamToVideo(el);
                      }}
                      autoPlay
                      muted
                      playsInline
                      className={`w-full h-full object-cover ${
                        mirrorPreview && !isScreenSharing ? 'scale-x-[-1]' : ''
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center">
                        {cameraLoading ? (
                          <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
                        ) : (
                          <CameraOff className="w-6 h-6 text-rose-400" />
                        )}
                      </div>
                      <div className="space-y-1 max-w-sm">
                        <p className="text-sm font-semibold">
                          {cameraLoading
                            ? 'Starting your camera...'
                            : !camEnabled && cameraStream
                            ? 'Camera paused — viewers will see your product cover'
                            : 'Camera preview is off'}
                        </p>
                        {cameraError && (
                          <p className="text-xs text-amber-300 leading-relaxed">{cameraError}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void startCameraPreview()}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>{cameraError ? 'Retry Camera' : 'Turn On Camera'}</span>
                      </button>
                    </div>
                  )}

                  {/* Top Studio Overlay */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                    <span className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-white text-[11px] font-semibold inline-flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          cameraStream && camEnabled ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                      {isScreenSharing
                        ? 'SCREEN PREVIEW'
                        : cameraStream && camEnabled
                        ? `CAMERA READY · ${videoQuality}`
                        : 'PREVIEW STANDBY'}
                    </span>

                    {/* Live Mic Audio Meter */}
                    <div className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-white text-[11px] inline-flex items-center gap-2">
                      {micEnabled ? (
                        <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5 text-rose-400" />
                      )}
                      <div className="w-16 h-1.5 rounded-full bg-white/20 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400 transition-all duration-75"
                          style={{ width: `${micEnabled ? micLevel : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* YouTube-Style Camera & Audio Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleCamTrack}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        camEnabled && cameraStream
                          ? 'bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0]'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {camEnabled && cameraStream ? (
                        <Camera className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                      ) : (
                        <CameraOff className="w-3.5 h-3.5" />
                      )}
                      <span>{camEnabled && cameraStream ? 'Cam On' : 'Cam Off'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleMicTrack}
                      disabled={!cameraStream}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                        micEnabled
                          ? 'bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0]'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {micEnabled ? (
                        <Mic className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5" />
                      )}
                      <span>{micEnabled ? 'Mic On' : 'Muted'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#F2F0EB] dark:hover:bg-[#22221F] cursor-pointer"
                    >
                      <SwitchCamera className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                      <span>{facingMode === 'user' ? 'Back Cam' : 'Selfie Cam'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMirrorPreview((m) => !m)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        mirrorPreview
                          ? 'bg-[#0D7A5F]/15 text-[#0D7A5F] dark:text-emerald-300 border border-[#0D7A5F]/30'
                          : 'bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0]'
                      }`}
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      <span>Mirror</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        isScreenSharing ? void startCameraPreview() : void startScreenShare()
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        isScreenSharing
                          ? 'bg-[#D97706] text-white'
                          : 'bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0]'
                      }`}
                    >
                      <MonitorUp className="w-3.5 h-3.5" />
                      <span>{isScreenSharing ? 'Back to Cam' : 'Share Screen'}</span>
                    </button>
                  </div>

                  {availableCameras.length > 1 && (
                    <select
                      aria-label="Choose camera device"
                      value={selectedDeviceId}
                      onChange={(e) => handleSelectCameraDevice(e.target.value)}
                      className="min-h-[36px] max-w-[180px] px-2.5 py-1 text-xs border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0]"
                    >
                      <option value="">Auto Camera</option>
                      {availableCameras.map((cam, idx) => (
                        <option key={cam.deviceId || idx} value={cam.deviceId}>
                          {cam.label || `Camera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Right: Stream Details Form */}
              <form onSubmit={handleCreateLive} className="lg:col-span-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                    Live Stream Title
                  </label>
                  <input
                    type="text"
                    value={newRoomTitle}
                    onChange={(e) => setNewRoomTitle(e.target.value)}
                    placeholder="e.g. Lagos Weekend Bag Flash Hour"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C] focus:outline-none focus:border-[#0D7A5F]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                    Pin Product on Screen
                  </label>
                  <select
                    value={newRoomClipId}
                    onChange={(e) => setNewRoomClipId(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                  >
                    {selectableClips.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title.slice(0, 36)} ({formatNaira(c.priceNaira)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#4A4945] dark:text-[#D4D1C8] block">
                    Escrow &amp; Delivery Sponsor
                  </label>
                  <select
                    value={newRoomSponsor}
                    onChange={(e) => setNewRoomSponsor(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                  >
                    <option value="Paystack Escrow">Paystack Escrow (0% buyer fee)</option>
                    <option value="GIG Logistics">GIG Logistics (₦1,200 flat courier)</option>
                    <option value="PalmPay Checkout">PalmPay Checkout</option>
                  </select>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#0D7A5F]/8 dark:bg-emerald-500/10 border border-[#0D7A5F]/20 text-xs text-[#4A4945] dark:text-[#D4D1C8] leading-relaxed">
                  Your live video stage stays open as soon as you press{' '}
                  <strong>Start Live Broadcast</strong>—switch cameras, mute/unmute, or pin another product anytime mid-show!
                </div>

                <button
                  type="submit"
                  disabled={startingLive}
                  className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Radio className="w-4 h-4 animate-pulse" />
                  <span>{startingLive ? 'Connecting Live Room...' : 'Start Live Broadcast'}</span>
                </button>
              </form>
            </div>
          </div>
        )
      )}

      {/* Active Live Room Switcher */}
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
        {rooms.map((room) => {
          const vendor = vendors.find((v) => v.id === room.vendorId);
          const selected = room.id === activeRoom?.id;
          return (
            <button
              key={room.id}
              type="button"
              onClick={() => setSelectedRoomId(room.id)}
              className={`min-h-[48px] px-4 py-2.5 rounded-2xl border text-left transition-colors shrink-0 cursor-pointer ${
                selected
                  ? 'border-[#141413] dark:border-[#F5F4F0] bg-[#141413] dark:bg-[#F5F4F0] text-white dark:text-[#141413]'
                  : 'border-[#E7E5E0] dark:border-[#2B2B27] bg-white dark:bg-[#161614] text-[#141413] dark:text-[#F5F4F0] hover:bg-[#F2F0EB] dark:hover:bg-[#22221F]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-rose-500">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  LIVE
                </span>
                <span className={selected ? 'text-white/60 dark:text-[#141413]/50' : 'text-[#8E8B84] dark:text-[#78756C]'}>·</span>
                <span className="font-mono-num">{room.viewers} watching</span>
                <span className={selected ? 'text-white/60 dark:text-[#141413]/50' : 'text-[#8E8B84] dark:text-[#78756C]'}>·</span>
                <span className="truncate max-w-[140px]">{vendor?.name}</span>
              </div>
              <p className="text-sm font-semibold mt-0.5 truncate max-w-[260px]">{room.title}</p>
            </button>
          );
        })}
      </div>

      {/* Main Live Stage + Interactive Chat & Reactions */}
      {activeRoom && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: YouTube Live Video Broadcast Stage + Host Studio Controls + Pinned Product Card */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="relative rounded-3xl overflow-hidden bg-[#141413] aspect-video border border-[#E7E5E0] dark:border-[#2B2B27]">
              {hostHasLiveStream && camEnabled ? (
                <video
                  ref={(el) => {
                    stageVideoRef.current = el;
                    attachStreamToVideo(el);
                  }}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover ${
                    mirrorPreview && !isScreenSharing ? 'scale-x-[-1]' : ''
                  }`}
                />
              ) : (
                <MediaFrame
                  src={activeRoom.coverImageUrl}
                  alt={activeRoom.title}
                  fallbackTone="from-stone-900 via-neutral-900 to-emerald-950"
                  fallbackLabel={activeRoom.title}
                  className="w-full h-full"
                />
              )}

              {/* Floating Cheer Reactions */}
              <div className="absolute right-6 bottom-20 pointer-events-none z-20">
                <AnimatePresence>
                  {reactions.map((r) => (
                    <motion.div
                      key={r.id}
                      initial={{ opacity: 0, y: 0, x: r.xOffset, scale: 0.7 }}
                      animate={{ opacity: 1, y: -110, x: r.xOffset, scale: 1.15 }}
                      exit={{ opacity: 0, y: -160 }}
                      transition={{ duration: 1.0, ease: 'easeOut' }}
                      className="px-3 py-1.5 rounded-full bg-white/95 text-[#141413] text-xs font-bold shadow-md mb-1"
                    >
                      {r.label}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              {/* Top YouTube-Style Live Bar */}
              <div className="absolute top-0 inset-x-0 p-4 bg-gradient-to-b from-black/80 via-black/35 to-transparent flex items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    LIVE
                  </span>
                  {isHostOfActiveRoom && (
                    <span className="text-xs font-mono-num bg-black/55 px-2.5 py-1 rounded-lg shrink-0">
                      {formatElapsed(elapsedSec)}
                    </span>
                  )}
                  <span className="text-xs font-mono-num bg-black/55 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 shrink-0">
                    <Users className="w-3.5 h-3.5" />
                    {activeRoom.viewers}
                  </span>
                  {hostVendor && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenProfile
                          ? onOpenProfile(hostVendor.id)
                          : onOpenVendorCommunity(hostVendor.id)
                      }
                      className="inline-flex items-center gap-2 text-xs font-medium text-white/95 hover:underline truncate cursor-pointer"
                    >
                      <span
                        className="w-6 h-6 rounded-full border border-white flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0"
                        style={{ backgroundColor: hostVendor.accentHex }}
                      >
                        {hostVendor.avatarUrl ? (
                          <img
                            src={hostVendor.avatarUrl}
                            alt={hostVendor.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          hostVendor.initials
                        )}
                      </span>
                      <span className="truncate">
                        {hostVendor.name} · {hostVendor.neighborhood}
                      </span>
                      <VendorBadgePill
                        vendor={hostVendor}
                        newSellerLimitNaira={newSellerLimitNaira}
                        compact
                        darkSurface
                      />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isHostOfActiveRoom ? (
                    onEndLiveRoom && (
                      <button
                        type="button"
                        onClick={() => {
                          stopCameraStream();
                          void onEndLiveRoom(activeRoom.id);
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <StopCircle className="w-3.5 h-3.5" />
                        <span>End Stream</span>
                      </button>
                    )
                  ) : (
                    hostVendor &&
                    onOpenVendorChat && (
                      <button
                        type="button"
                        onClick={() => onOpenVendorChat(hostVendor.id)}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>DM Seller</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              {cameraError && isHostOfActiveRoom && (
                <div className="absolute top-14 left-4 right-4 z-10 px-3 py-2 rounded-xl bg-black/80 text-amber-200 text-xs flex items-center justify-between gap-3">
                  <span>{cameraError}</span>
                  <button
                    type="button"
                    onClick={() => void startCameraPreview()}
                    className="px-2.5 py-1 rounded-lg bg-[#0D7A5F] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    Retry Cam
                  </button>
                </div>
              )}

              {/* Quick Interactive Cheer Buttons on Broadcast */}
              <div className="absolute right-3 bottom-4 flex items-center gap-1.5 z-10">
                {[
                  { label: 'Love it!', icon: Heart },
                  { label: 'Fire!', icon: Flame },
                  { label: 'Show closer', icon: ThumbsUp },
                ].map((btn) => {
                  const Icon = btn.icon;
                  return (
                    <motion.button
                      key={btn.label}
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      onClick={() => {
                        triggerReaction(btn.label);
                        onPostLiveChat(activeRoom.id, `Cheered: ${btn.label}`);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Icon className="w-3.5 h-3.5 text-amber-300" />
                      <span className="hidden sm:inline">{btn.label}</span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Bottom Sponsorship & Live Title Scrim */}
              <div className="absolute bottom-0 inset-x-0 p-4 pt-12 bg-gradient-to-t from-black/90 via-black/55 to-transparent text-white space-y-1.5 pr-36 sm:pr-64">
                <div className="flex items-center gap-1.5 text-xs text-amber-300 font-medium">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Sponsored by {activeRoom.sponsorName} · {activeRoom.sponsorPerk}
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                  {activeRoom.title}
                </h2>
              </div>
            </div>

            {/* YouTube Live Host Control Deck (when you are the broadcaster!) */}
            {isHostOfActiveRoom && (
              <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleCamTrack}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        camEnabled && cameraStream
                          ? 'bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0]'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {camEnabled && cameraStream ? (
                        <Camera className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                      ) : (
                        <CameraOff className="w-3.5 h-3.5" />
                      )}
                      <span>{camEnabled && cameraStream ? 'Camera On' : 'Start Camera'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleMicTrack}
                      disabled={!cameraStream}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                        micEnabled
                          ? 'bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0]'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {micEnabled ? (
                        <Mic className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-emerald-400" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5" />
                      )}
                      <span>{micEnabled ? 'Mic On' : 'Muted'}</span>
                      {micEnabled && cameraStream && (
                        <span className="w-8 h-1.5 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden ml-1">
                          <span
                            className="block h-full bg-[#0D7A5F] dark:bg-emerald-400 transition-all duration-75"
                            style={{ width: `${micLevel}%` }}
                          />
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <SwitchCamera className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                      <span>Flip Cam</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMirrorPreview((m) => !m)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        mirrorPreview
                          ? 'bg-[#0D7A5F]/15 text-[#0D7A5F] dark:text-emerald-300 border border-[#0D7A5F]/30'
                          : 'bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0]'
                      }`}
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      <span>Mirror</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        isScreenSharing ? void startCameraPreview() : void startScreenShare()
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        isScreenSharing
                          ? 'bg-[#D97706] text-white'
                          : 'bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#E7E5E0] dark:border-[#2B2B27] text-[#141413] dark:text-[#F5F4F0]'
                      }`}
                    >
                      <MonitorUp className="w-3.5 h-3.5" />
                      <span>{isScreenSharing ? 'Back to Cam' : 'Share Screen'}</span>
                    </button>
                  </div>

                  {onSwitchPinnedClip && selectableClips.length > 1 && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-[#6B6860] dark:text-[#9C988E]">
                        Pin Item:
                      </span>
                      <select
                        value={activeRoom.pinnedItem.clipId}
                        onChange={(e) => {
                          const nextClip = selectableClips.find((c) => c.id === e.target.value);
                          if (nextClip) void onSwitchPinnedClip(activeRoom.id, nextClip);
                        }}
                        className="min-h-[36px] max-w-[200px] px-2.5 py-1 text-xs font-medium border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0]"
                      >
                        {selectableClips.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} ({formatNaira(c.priceNaira)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Pinned On-Screen Product & Real-Time Bidding Controls */}
            <div className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <MediaFrame
                  src={activeRoom.pinnedItem.imageUrl}
                  alt={activeRoom.pinnedItem.title}
                  className="w-16 h-16 rounded-xl shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-[#0D7A5F] dark:text-emerald-400">
                    On Screen Now · {activeRoom.pinnedItem.remainingUnits} left
                  </p>
                  <h3 className="font-display text-base font-bold text-[#141413] dark:text-[#F5F4F0] truncate">
                    {activeRoom.pinnedItem.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="text-[#4A4945] dark:text-[#D4D1C8]">
                      Highest Bid:{' '}
                      <strong className="font-mono-num text-[#D97706] dark:text-amber-400 text-sm">
                        {formatNaira(activeRoom.pinnedItem.currentBidNaira)}
                      </strong>
                    </span>
                    <span className="text-[#6B6860] dark:text-[#9C988E]">
                      by {activeRoom.pinnedItem.highestBidder}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    const nextBid = activeRoom.pinnedItem.currentBidNaira + 1000;
                    onPlaceLiveBid(activeRoom.id, nextBid);
                    triggerReaction(`Bid ${formatNaira(nextBid)}!`);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Gavel className="w-4 h-4" />
                  <span>
                    Bid {formatNaira(activeRoom.pinnedItem.currentBidNaira + 1000)}
                  </span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() =>
                    onBuyPinnedItem(
                      activeRoom.pinnedItem.clipId,
                      activeRoom.pinnedItem.buyNowNaira
                    )
                  }
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#0A634D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Buy Safe {formatNaira(activeRoom.pinnedItem.buyNowNaira)}</span>
                </motion.button>
              </div>
            </div>
          </div>

          {/* Right: Live Room Chat & Custom Bid Panel */}
          <div className="lg:col-span-5 bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-3xl p-5 flex flex-col justify-between min-h-[420px]">
            <div className="pb-3 border-b border-[#EFECE6] dark:border-[#252521] flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-[#141413] dark:text-[#F5F4F0]">
                  Live Party Chat &amp; Bids
                </h3>
                <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
                  Say hi, ask to see closer, or tap to bid!
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#0D7A5F] dark:text-emerald-400" />
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-2.5 max-h-[320px]">
              {activeRoomMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`px-3.5 py-2.5 rounded-xl text-sm ${
                    msg.bidNaira
                      ? 'bg-[#D97706]/10 dark:bg-amber-500/10 border border-[#D97706]/25 dark:border-amber-500/30'
                      : 'bg-[#FAF9F6] dark:bg-[#0C0C0B] border border-[#EFECE6] dark:border-[#252521]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-0.5">
                    <span className="font-semibold text-[#141413] dark:text-[#F5F4F0]">{msg.user}</span>
                    <span className="text-[#6B6860] dark:text-[#9C988E]">{msg.timestamp}</span>
                  </div>
                  <p className="text-[#3A3935] dark:text-[#D4D1C8]">
                    {msg.text}{' '}
                    {msg.bidNaira && (
                      <span className="font-mono-num font-bold text-[#B45309] dark:text-amber-300">
                        ({formatNaira(msg.bidNaira)})
                      </span>
                    )}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#EFECE6] dark:border-[#252521] space-y-2.5">
              <form onSubmit={handleCustomBidSubmit} className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={customBid}
                  onChange={(e) => setCustomBid(e.target.value)}
                  placeholder={`Your bid (> ${formatNaira(activeRoom.pinnedItem.currentBidNaira)})`}
                  className="flex-1 min-h-[42px] px-3.5 py-2 text-xs font-mono-num border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C] focus:outline-none focus:border-[#D97706]"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  Place Bid
                </button>
              </form>

              <form onSubmit={handleChatSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Write a message to the seller..."
                  className="flex-1 min-h-[42px] px-3.5 py-2 text-sm border border-[#E7E5E0] dark:border-[#2B2B27] rounded-xl bg-[#FAF9F6] dark:bg-[#0C0C0B] text-[#141413] dark:text-[#F5F4F0] placeholder:text-[#8E8B84] dark:placeholder:text-[#78756C] focus:outline-none focus:border-[#0D7A5F]"
                />
                <button
                  type="submit"
                  aria-label="Send live chat message"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Saved Live Replay Highlights */}
      <div className="space-y-4 pt-2">
        <div>
          <h2 className="font-display text-xl font-bold text-[#141413] dark:text-[#F5F4F0]">
            Earlier Live Highlights
          </h2>
          <p className="text-xs text-[#6B6860] dark:text-[#9C988E]">
            Missed the party? Watch short clips from earlier shows and grab the items!
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {replays.map((rep) => {
            const vendor = vendors.find((v) => v.id === rep.vendorId);
            return (
              <div
                key={rep.id}
                className="bg-white dark:bg-[#161614] border border-[#E7E5E0] dark:border-[#2B2B27] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div className="relative aspect-[4/3] bg-stone-900">
                  <MediaFrame
                    src={rep.imageUrl}
                    alt={rep.title}
                    className="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-between p-4 text-white">
                    <div className="flex items-center justify-between text-xs">
                      <span className="bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {rep.durationLabel}
                      </span>
                      <span className="font-mono-num bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                        {rep.views.toLocaleString()} views
                      </span>
                    </div>
                    <div>
                      <p className="text-xs text-emerald-300 font-medium">{rep.timestampTag}</p>
                      <p className="font-display text-base font-bold leading-snug mt-0.5">
                        {rep.title}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#6B6860] dark:text-[#9C988E]">
                      <span>{vendor?.name}</span>
                      <VendorBadgePill
                        vendor={vendor}
                        newSellerLimitNaira={newSellerLimitNaira}
                        compact
                      />
                      <span>· {vendor?.neighborhood}</span>
                    </div>
                    <p className="text-xs text-[#4A4945] dark:text-[#D4D1C8] leading-relaxed">{rep.summary}</p>
                  </div>

                  <div className="pt-2 border-t border-[#EFECE6] dark:border-[#252521] flex items-center justify-between gap-3">
                    <span className="font-mono-num text-base font-bold text-[#141413] dark:text-[#F5F4F0]">
                      {formatNaira(rep.priceNaira)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenReplayClip(rep.clipId)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F4F0] hover:bg-[#2B2B29] dark:hover:bg-[#E2E0D8] text-white dark:text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Watch &amp; Buy</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
