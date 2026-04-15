import { Component, Input, ElementRef, ViewChild, AfterViewInit, OnDestroy, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Track, Participant, ParticipantEvent } from 'livekit-client';
import { LivekitService } from '../services/livekit.service';

@Component({
  selector: 'app-participant',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="participant-container" 
         [class.is-speaking]="isSpeaking"
         [class.video-off]="isCameraOff"
         [style.borderColor]="randomColor"
         [style.boxShadow]="'0 0 20px ' + randomColor + '44'">
      <div class="media-container">
        <video #videoElement class="video-track" [class.no-video]="isCameraOff" autoplay playsinline muted></video>
      </div>
      
      <!-- Full-tile Color Background when camera is off -->
      @if (isCameraOff) {
        <div class="avatar-container" [style.backgroundColor]="randomColor">
          <div class="avatar-circle">
            {{ initials }}
          </div>
        </div>
      }

      <div class="info-bar">
        <span class="name">{{ participant.identity }} {{ isLocal ? '(You)' : '' }}</span>
        @if (isSpeaking) {
          <div class="voice-bars">
            <div class="bar"></div>
            <div class="bar"></div>
            <div class="bar"></div>
          </div>
        }
        @if (isHost) {
          <span class="host-chip">Host</span>
        }
        @if (isScreenShare) {
          <span class="screen-share-badge">
            ✓ Screen Share
          </span>
        }
      </div>

      <!-- Top Left Pin Button -->
      <button class="pin-toggle" (click)="togglePin($event)" [class.active]="isPinned">
        <span class="icon-pin"></span>
      </button>

      <!-- Top Right Mic Indicator -->
      <div class="mic-status" [class.muted]="isMuted">
        @if (isMuted) {
          <div class="icon-mic-off-small"></div>
        } @else {
          <div class="icon-mic-small"></div>
          @if (isSpeaking) {
            <div class="mic-mini-visualizer">
              <span></span><span></span><span></span>
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: flex;
      justify-content: center;
      align-items: center;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
    }
    .participant-container {
      position: relative;
      width: 100%; height: 100%;
      background: #202124;
      border-radius: 8px;
      overflow: hidden;
      border: 3px solid transparent;
      display: flex; align-items: center; justify-content: center;
      transition: border-color 0.2s, box-shadow 0.2s;

      &.is-speaking {
        border-color: #8ab4f8 !important;
        box-shadow: 0 0 0 4px #8ab4f8, 0 0 20px #8ab4f8 !important;
        animation: speak-pulse 1s infinite;
      }
    }

    @keyframes speak-pulse {
      0% { box-shadow: 0 0 0 2px #8ab4f8, 0 0 10px #8ab4f8; }
      50% { box-shadow: 0 0 0 4px #8ab4f8, 0 0 20px #8ab4f8; }
      100% { box-shadow: 0 0 0 2px #8ab4f8, 0 0 10px #8ab4f8; }
    }
    .media-container {
      width: 100%;
      height: 100%;
      background: #202124;
    }
    .video-track {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .participant-container.video-off .video-track,
    .video-track.no-video {
      visibility: hidden;
    }
    
    .participant-container.video-off .media-container {
      background: transparent;
    }

    .avatar-container {
      position: absolute;
      inset: 0;
      display: flex;
      justify-content: center;
      align-items: center;
      transition: background-color 0.3s ease;
      z-index: 5;
    }
    .avatar-circle {
      width: 100px;
      height: 100px;
      background: rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(4px);
      color: white;
      border-radius: 50%;
      display: flex;
      justify-content: center;
      align-items: center;
      font-size: 2.5rem;
      font-weight: 500;
      text-transform: uppercase;
      box-shadow: 0 4px 12px rgba(0,0,0,0.2);
      border: 2px solid rgba(255, 255, 255, 0.3);
      position: relative;
      z-index: 2;

      &:after {
        content: '';
        position: absolute;
        inset: -10px;
        border-radius: 50%;
        border: 2px solid #8ab4f8;
        opacity: 0;
        transition: opacity 0.3s;
      }
    }

    .is-speaking .avatar-circle:after {
      opacity: 1;
      animation: ripple 1.5s infinite ease-out;
    }

    @keyframes ripple {
      0% { transform: scale(0.9); opacity: 0; }
      50% { opacity: 0.5; }
      100% { transform: scale(1.4); opacity: 0; }
    }

    .info-bar {
      position: absolute;
      bottom: 8px;
      left: 12px;
      padding: 4px 8px;
      background: rgba(0,0,0,0.4);
      border-radius: 4px;
      backdrop-filter: blur(2px);
      display: flex;
      align-items: center;
      gap: 8px;
      z-index: 10;

      .name { font-weight: 500; font-size: 0.85rem; color: white; }
    }

    .voice-bars {
      display: flex;
      align-items: flex-end;
      gap: 2px;
      height: 12px;
      
      .bar {
        width: 3px;
        background: #8ab4f8;
        border-radius: 1px;
        animation: bar-grow 0.6s infinite ease-in-out;
        
        &:nth-child(2) { animation-delay: 0.2s; height: 100%; }
        &:nth-child(3) { animation-delay: 0.4s; height: 60%; }
        &:nth-child(1) { height: 80%; }
      }
    }

    @keyframes bar-grow {
      0%, 100% { height: 4px; }
      50% { height: 12px; }
    }

    .mic-status {
      position: absolute;
      top: 10px;
      right: 10px;
      width: 28px;
      height: 28px;
      background: rgba(32, 33, 36, 0.4);
      backdrop-filter: blur(4px);
      border-radius: 4px;
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 10;
    }

    .icon-mic-off-small {
       width: 16px;
       height: 16px;
       background-color: white;
       -webkit-mask-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17l1.42 1.42C16.81 12.15 17 11.59 17 11V5c0-1.66-1.34-3-3-3S11 3.34 11 5v.17l4 4c.01.27.01.55-.02.83zm-10.43-5l1.43 1.43L5 11c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c.58-.08 1.15-.24 1.68-.45l1.03 1.03c-.8.36-1.66.58-2.71.58-2.76 0-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 1.25.37 2.42 1 3.39l-1.45-1.44z"/></svg>');
       mask-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17l1.42 1.42C16.81 12.15 17 11.59 17 11V5c0-1.66-1.34-3-3-3S11 3.34 11 5v.17l4 4c.01.27.01.55-.02.83zm-10.43-5l1.43 1.43L5 11c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c.58-.08 1.15-.24 1.68-.45l1.03 1.03c-.8.36-1.66.58-2.71.58-2.76 0-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 1.25.37 2.42 1 3.39l-1.45-1.44z"/></svg>');
       mask-repeat: no-repeat;
       -webkit-mask-repeat: no-repeat;
       mask-size: contain;
       -webkit-mask-size: contain;
    }

    .pin-toggle {
      position: absolute;
      top: 10px;
      left: 10px;
      width: 28px;
      height: 28px;
      padding: 0;
      border: none;
      background: rgba(32, 33, 36, 0.4);
      border-radius: 4px;
      color: white;
      display: flex;
      justify-content: center;
      align-items: center;
      cursor: pointer;
      z-index: 15;
      backdrop-filter: blur(4px);
      transition: all 0.2s;

      &:hover {
        background: rgba(138, 180, 248, 0.8);
        transform: scale(1.1);
      }
      
      &.active {
        background: #8ab4f8;
        color: #202124;
        box-shadow: 0 0 10px rgba(138, 180, 248, 0.5);
      }
    }

    .icon-pin {
       width: 16px;
       height: 16px;
       background-color: currentColor;
       -webkit-mask-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M16 9V4l1 1V2H7v2l1-1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>');
       mask-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M16 9V4l1 1V2H7v2l1-1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>');
       mask-repeat: no-repeat;
       -webkit-mask-repeat: no-repeat;
       mask-size: contain;
       -webkit-mask-size: contain;
    }

    .icon-mic-small {
       width: 16px;
       height: 16px;
       background-color: white;
       -webkit-mask-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>');
       mask-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>');
       mask-repeat: no-repeat;
       -webkit-mask-repeat: no-repeat;
       mask-size: contain;
       -webkit-mask-size: contain;
    }

    .screen-share-badge {
      background: #8ab4f8;
      color: #202124;
      padding: 1px 6px;
      border-radius: 2px;
      font-size: 0.65rem;
      font-weight: 700;
    }

    .speaking-indicator {
      display: flex;
      align-items: center;
      gap: 4px;
      background: rgba(138, 180, 248, 0.9);
      color: #202124;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 0.7rem;
      font-weight: 700;
      animation: indicator-pop 0.3s ease-out;
    }

    @keyframes indicator-pop {
      from { transform: scale(0.8); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }

    .speaking-wave {
      width: 8px;
      height: 8px;
      background: #202124;
      border-radius: 50%;
      animation: wave-pulse 1s infinite;
    }

    @keyframes wave-pulse {
      0% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.5); opacity: 0.5; }
      100% { transform: scale(1); opacity: 1; }
    }
  `]
})
export class ParticipantComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) participant!: Participant;
  @Input() isHost = false;
  @ViewChild('videoElement') videoElement?: ElementRef<HTMLVideoElement>;

  public livekit = inject(LivekitService);
  private cdr = inject(ChangeDetectorRef);
  private attachedTrack?: Track;
  private attachedTrackSid?: string;
  private trackMediaStreamCache = new Map<string, MediaStream>();

  public randomColor: string;

  constructor() {
    const colors = ['#8ab4f8', '#ff8bcb', '#f28b82', '#fdd663', '#81c995', '#c58af9', '#78d9ec'];
    this.randomColor = colors[Math.floor(Math.random() * colors.length)];
  }

  get isLocal() {
    return (this.participant as any).isLocal || this.participant.identity.includes('(You)');
  }

  get initials() {
    return this.participant.identity.substring(0, 2).toUpperCase() || '?';
  }

  get isCameraOff() {
    const pubs = Array.from(this.participant.videoTrackPublications.values());
    const hasScreenShare = pubs.some(
      (p) => p.track && p.source === Track.Source.ScreenShare && !p.isMuted,
    );
    const hasCameraVideo = pubs.some(
      (p) => p.track && p.source === Track.Source.Camera && !p.isMuted,
    );
    return !(hasScreenShare || hasCameraVideo);
  }

  get isSpeaking() {
    return this.participant.isSpeaking;
  }

  get isMuted() {
    return !this.participant.isMicrophoneEnabled;
  }

  get isScreenShare() {
    return this.participant.isScreenShareEnabled;
  }
  
  get isPinned() {
    return this.livekit.pinnedSids().includes(this.participant.sid);
  }

  togglePin(event: MouseEvent) {
    event.stopPropagation();
    this.livekit.togglePin(this.participant.sid);
  }

  ngAfterViewInit() {
    this.attachBestTrack();
    this.setupListeners();
  }

  private setupListeners() {
    const events = [
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.TrackSubscribed,
      ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
      ParticipantEvent.LocalTrackPublished,
      ParticipantEvent.LocalTrackUnpublished,
    ];

    events.forEach(event => {
      this.participant.on(event as any, () => {
        this.attachBestTrack();
        this.cdr.markForCheck();
      });
    });
  }

  private getTrackMediaStream(track: Track): MediaStream {
    if (track.mediaStream) {
      return track.mediaStream;
    }

    const sid = track.sid || track.mediaStreamTrack.id;
    if (!this.trackMediaStreamCache.has(sid)) {
      this.trackMediaStreamCache.set(sid, new MediaStream([track.mediaStreamTrack]));
    }

    return this.trackMediaStreamCache.get(sid)!;
  }

  private attachBestTrack() {
    const pubs = Array.from(this.participant.videoTrackPublications.values());
    
    // 1. Prioritize active Screen Share
    // 2. Fallback to active Camera
    const videoTrack = pubs.find(p => p.track && p.source === 'screen_share' && !p.isMuted)?.track || 
                       pubs.find(p => p.track && p.source === 'camera' && !p.isMuted)?.track;

    if (!this.videoElement) {
      return;
    }

    const videoEl = this.videoElement.nativeElement;
    const videoTrackSid = videoTrack ? ((videoTrack as any).sid || '') : '';

    if (videoTrack) {
      if (this.attachedTrackSid === videoTrackSid && videoTrack.attachedElements.includes(videoEl)) {
        return;
      }

      if (this.attachedTrack) {
        this.attachedTrack.detach(videoEl);
      }

      this.attachedTrack = videoTrack as Track;
      this.attachedTrackSid = videoTrackSid;
      const mediaStream = this.getTrackMediaStream(this.attachedTrack);
      if (videoEl.srcObject !== mediaStream) {
        videoEl.srcObject = mediaStream;
      }
      this.attachedTrack.attach(videoEl);
      videoEl.play().catch(() => {});
    } else {
      if (this.attachedTrack) {
        this.attachedTrack.detach(videoEl);
      }
      this.attachedTrack = undefined;
      this.attachedTrackSid = undefined;
      if (videoEl.srcObject) {
        videoEl.srcObject = null;
      }
    }
  }

  ngOnDestroy() {
    this.participant.removeAllListeners();
    if (this.attachedTrack && this.videoElement) {
      this.attachedTrack.detach(this.videoElement.nativeElement);
    }
  }
}
