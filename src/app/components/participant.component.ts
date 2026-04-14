import { Component, Input, ElementRef, ViewChild, AfterViewInit, OnDestroy, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Track, Participant, ParticipantEvent } from 'livekit-client';

@Component({
  selector: 'app-participant',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="participant-container" 
         [class.is-speaking]="isSpeaking"
         [style.borderColor]="randomColor"
         [style.boxShadow]="'0 0 20px ' + randomColor + '44'">
      <div #mediaContainer class="media-container"></div>
      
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
        @if (isHost) {
          <span class="host-chip">Host</span>
        }
        @if (isScreenShare) {
          <span class="screen-share-badge">
            ✓ Screen Share
          </span>
        }
      </div>

      <!-- Top Right Mic Indicator -->
      <div class="mic-status" [class.muted]="isMuted">
        <div class="icon-mic-small"></div>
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
    ::ng-deep video {
      width: 100%;
      height: 100%;
      object-fit: cover;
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
    }

    .info-bar {
      position: absolute;
      bottom: 8px;
      left: 12px;
      .name { font-weight: 500; font-size: 0.85rem; }
      
      .host-chip {
        background: rgba(255, 255, 255, 0.2);
        color: white;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        border: 1px solid rgba(255, 255, 255, 0.3);
      }
      font-weight: 500;
      color: white;
      display: flex;
      align-items: center;
      gap: 6px;
      text-shadow: 0 1px 2px rgba(0,0,0,0.8);
      z-index: 10;
    }

    .mic-status {
      position: absolute;
      top: 10px;
      right: 10px;
      width: 24px;
      height: 24px;
      background: rgba(32, 33, 36, 0.6);
      border-radius: 50%;
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 10;
      
      &.muted {
        background: rgba(234, 67, 53, 0.8);
      }
    }

    .icon-mic-small {
       width: 14px;
       height: 14px;
       background-color: white;
       mask-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>');
       mask-repeat: no-repeat;
       mask-size: contain;
    }

    .screen-share-badge {
      background: #8ab4f8;
      color: #202124;
      padding: 1px 6px;
      border-radius: 2px;
      font-size: 0.65rem;
      font-weight: 700;
    }
  `]
})
export class ParticipantComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) participant!: Participant;
  @Input() isHost = false;
  @ViewChild('mediaContainer') mediaContainer?: ElementRef<HTMLDivElement>;

  private cdr = inject(ChangeDetectorRef);
  private attachedTrack?: Track;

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
    // Show placeholder only if there are NO active video tracks at all (neither camera nor screen sharing)
    const hasActiveVideo = Array.from(this.participant.videoTrackPublications.values()).some(p => p.track && !p.isMuted);
    return !hasActiveVideo;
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

  ngAfterViewInit() {
    this.attachBestTrack();
    this.setupListeners();
  }

  private setupListeners() {
    const events = [
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
      ParticipantEvent.TrackSubscribed,
      ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.LocalTrackPublished,
      ParticipantEvent.LocalTrackUnpublished,
      ParticipantEvent.ConnectionQualityChanged,
      ParticipantEvent.IsSpeakingChanged
    ];

    events.forEach(event => {
      this.participant.on(event as any, () => {
        this.attachBestTrack();
        this.cdr.markForCheck();
      });
    });
  }

  private attachBestTrack() {
    const pubs = Array.from(this.participant.videoTrackPublications.values());
    
    // 1. Prioritize Screen Share
    // 2. Fallback to Camera
    const videoTrack = pubs.find(p => p.track && p.source === 'screen_share')?.track || 
                       pubs.find(p => p.track && p.source === 'camera')?.track;

    if (videoTrack) {
      if (this.attachedTrack === videoTrack) return;
      if (this.attachedTrack) this.attachedTrack.detach();
      
      this.attachedTrack = videoTrack as Track;
      if (this.mediaContainer) {
        const element = this.attachedTrack.attach();
        this.mediaContainer.nativeElement.innerHTML = '';
        this.mediaContainer.nativeElement.appendChild(element);
      }
    } else {
      if (this.attachedTrack) {
        this.attachedTrack.detach();
        this.attachedTrack = undefined;
      }
      if (this.mediaContainer) this.mediaContainer.nativeElement.innerHTML = '';
    }
  }

  ngOnDestroy() {
    this.participant.removeAllListeners();
    if (this.attachedTrack) {
      this.attachedTrack.detach();
    }
  }
}
