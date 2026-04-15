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
    },
    audioCaptureDefaults: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    }
  });
  
  public connectionState = signal<ConnectionState>(ConnectionState.Disconnected);
  public allParticipants = signal<Participant[]>([]);
  public isMicEnabled = signal(true);
  public isCamEnabled = signal(false);
  public tracks = signal<ParticipantTrack[]>([]);
  public pinnedSids = signal<string[]>([]);
  public errorMessage = signal<string | null>(null);
  public hasCamera = signal<boolean>(true);
  public hasMic = signal<boolean>(true);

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
    if (track.kind === 'audio') {
      const isLocalUser = participant.isLocal || participant.identity.includes('(You)');
      const trackId = (track as any).sid || 'no-id';

      if (isLocalUser) {
        console.warn(`[AUDIO SAFETY] !!! BLOCKED local audio for: ${participant.identity} (ID: ${trackId})`);
        return;
      }

      console.log(`[AUDIO SAFETY] !!! ATTACHING remote audio for: ${participant.identity} (ID: ${trackId})`);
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
      
      // Check hardware availability
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.hasCamera.set(devices.some(d => d.kind === 'videoinput'));
      this.hasMic.set(devices.some(d => d.kind === 'audioinput'));

      // Enable Audio individually, Video stays off by default
      if (this.hasMic()) {
        try {
          await this.room.localParticipant.setMicrophoneEnabled(true);
        } catch (e) { console.warn('Microphone error', e); }
      }

      if (this.hasCamera()) {
        try {
          await this.room.localParticipant.setCameraEnabled(false);
        } catch (e) { console.warn('Camera error', e); }
      }

      if (!this.hasMic() && !this.hasCamera()) {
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

  togglePin(sid: string) {
    this.pinnedSids.update(prev => 
      prev.includes(sid) ? prev.filter(s => s !== sid) : [...prev, sid]
    );
  }

  async disconnect() {
    await this.room.disconnect();
    this.tracks.set([]);
  }
}
