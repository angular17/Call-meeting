import { Injectable, signal } from '@angular/core';
import {
  Room,
  RoomEvent,
  RemoteParticipant,
  Participant,
  Track,
  ConnectionState,
} from 'livekit-client';

export interface ParticipantTrack {
  participant: Participant;
  track: Track;
  identity: string;
}

@Injectable({
  providedIn: 'root',
})
export class LivekitService {
  public room = new Room({
    adaptiveStream: true,
    dynacast: true,
    publishDefaults: {
      simulcast: true,
    },
    videoCaptureDefaults: {
      resolution: {
        width: 1280,
        height: 720,
        frameRate: 30,
      }
    }
  });
  
  public connectionState = signal<ConnectionState>(ConnectionState.Disconnected);
  public allParticipants = signal<Participant[]>([]);
  public isMicEnabled = signal(true);
  public isCamEnabled = signal(true);
  public tracks = signal<ParticipantTrack[]>([]);
  public errorMessage = signal<string | null>(null);

  constructor() {
    this.setupRoomListeners();
  }

  private updateParticipants() {
    if (!this.room) return;
    const participants: Participant[] = [];
    if (this.room.localParticipant) {
      participants.push(this.room.localParticipant);
    }
    participants.push(...Array.from(this.room.remoteParticipants.values()));
    this.allParticipants.set(participants);
    
    // Sync local media states
    if (this.room.localParticipant) {
      this.isMicEnabled.set(this.room.localParticipant.isMicrophoneEnabled);
      this.isCamEnabled.set(this.room.localParticipant.isCameraEnabled);
    }
  }

  private setupRoomListeners() {
    this.room
      .on(RoomEvent.ConnectionStateChanged, (state) => {
        this.connectionState.set(state);
        this.updateParticipants();
      })
      .on(RoomEvent.ParticipantConnected, () => this.updateParticipants())
      .on(RoomEvent.ParticipantDisconnected, () => this.updateParticipants())
      .on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        this.addTrack(track, participant);
      })
      .on(RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
        this.removeTrack(track, participant);
      })
      .on(RoomEvent.LocalTrackPublished, (publication, participant) => {
        if (publication.track) {
          this.addTrack(publication.track, participant);
        }
      })
      .on(RoomEvent.LocalTrackUnpublished, (publication, participant) => {
        if (publication.track) {
          this.removeTrack(publication.track, participant);
        }
      })
      .on(RoomEvent.ParticipantConnected, () => {
        this.updateParticipants();
      })
      .on(RoomEvent.ParticipantDisconnected, () => {
        this.updateParticipants();
      });
  }

  private addTrack(track: Track, participant: Participant) {
    const isLocal = participant.sid === this.room.localParticipant?.sid;
    
    // 1. ONLY play audio from other people (remote participants)
    // NEVER attach your own audio track, or you will hear yourself (Echo)
    if (track.kind === 'audio' && !isLocal) {
      track.attach(); 
    }
    
    // 2. Update our list of tracks for the UI to render
    if (track.kind === 'video') {
      this.tracks.update((ts) => {
        if (ts.some((t) => t.track === track)) return ts;
        return [...ts, { track, participant, identity: participant.identity }];
      });
    }
  }

  private removeTrack(track: Track, participant: Participant) {
    this.tracks.update((ts) => ts.filter((t) => t.track !== track));
  }

  async connect(url: string, token: string) {
    try {
      this.errorMessage.set(null);
      await this.room.connect(url, token);
      
      // Enable Audio/Video individually to avoid "device not found" errors if one is missing
      let hasHardware = false;
      try {
        await this.room.localParticipant.setMicrophoneEnabled(true);
        hasHardware = true;
      } catch (e) { console.warn('No microphone found'); }

      try {
        await this.room.localParticipant.setCameraEnabled(true);
        hasHardware = true;
      } catch (e) { console.warn('No camera found'); }

      if (!hasHardware) {
        this.errorMessage.set('Connected, but could not find any audio or video devices.');
      }
    } catch (error: any) {
      const msg = error?.message || 'Failed to connect to LiveKit';
      this.errorMessage.set(msg);
      console.log('Failed to connect to LiveKit:', error);
      throw error;
    }
  }

  async toggleCamera(enabled: boolean) {
    if (this.room.localParticipant) {
      await this.room.localParticipant.setCameraEnabled(enabled);
      this.isCamEnabled.set(enabled);
    }
  }

  async toggleMicrophone(enabled: boolean) {
    if (this.room.localParticipant) {
      await this.room.localParticipant.setMicrophoneEnabled(enabled);
      this.isMicEnabled.set(enabled);
    }
  }

  async toggleScreenShare(enabled: boolean) {
    if (enabled) {
      await this.room.localParticipant.setScreenShareEnabled(true, { audio: true });
    } else {
      await this.room.localParticipant.setScreenShareEnabled(false);
    }
  }

  async disconnect() {
    await this.room.disconnect();
    this.tracks.set([]);
  }
}
