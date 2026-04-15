import { Component, inject, signal, ChangeDetectionStrategy, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LivekitService } from './services/livekit.service';
import { ParticipantComponent } from './components/participant.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, ParticipantComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  public livekit = inject(LivekitService);

  public backendUrl = signal(globalThis.location.origin);
  public url = signal('ws://localhost:7880');
  public room = signal('Amplify');
  public identity = signal('');
  public token = signal('');
  
  public connectionState = this.livekit.connectionState;
  
  // Use the allParticipants signal directly from the service
  public participants = computed(() => {
    const all = this.livekit.allParticipants();
    
    // Sort: Earliest joiner stays at index 0 (The "Host")
    return [...all].sort((a, b) => {
      const aTime = a.joinedAt?.getTime() ?? 0;
      const bTime = b.joinedAt?.getTime() ?? 0;
      if (aTime !== bTime) {
        return aTime - bTime;
      }
      return a.sid.localeCompare(b.sid);
    });
  });

  public pinnedSids = this.livekit.pinnedSids;
  public hasPins = computed(() => this.pinnedSids().length > 0);

  public pinnedParticipants = computed(() => {
    const pins = this.pinnedSids();
    return this.participants().filter((p) => pins.includes(p.sid));
  });

  public mainStageParticipant = computed(() => {
    const pins = this.pinnedSids();
    const all = this.participants();
    if (!all.length) return null;

    // First pinned user gets the large main stage.
    if (pins.length) {
      return all.find((p) => p.sid === pins[0]) ?? all[0];
    }

    // Default behavior: earliest joiner remains on stage.
    return all[0];
  });

  public sideRailParticipants = computed(() => {
    const main = this.mainStageParticipant();
    if (!main) return [];
    return this.participants().filter((p) => p.sid !== main.sid);
  });

  public isScreenSharing = signal(false);
  public isMuted = computed(() => !this.livekit.isMicEnabled());
  public isCameraOff = computed(() => !this.livekit.isCamEnabled());
  public isHandRaised = signal(false);
  public showSidebar = signal(false);
  public showPopup = signal(true);
  public showMeetingMenu = signal(false);
  public hasLeft = signal(false);
  public activeTab = signal<'people' | 'chat'>('people');
  public currentTime = signal(new Date());
  public showParticipantsList = signal(false);
  public showCameraPopover = signal(false);
  public errorMessage = this.livekit.errorMessage;

  get allParticipants() {
    return this.participants();
  }

  constructor() {
    setInterval(() => this.currentTime.set(new Date()), 1000);
    
    // Auto-fill room from URL if present (?room=ABC)
    const params = new URLSearchParams(globalThis.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      this.room.set(roomParam);
    }
  }

  async copyLink() {
    const url = `${globalThis.location.origin}${globalThis.location.pathname}?room=${this.room()}`;
    await navigator.clipboard.writeText(url);
    this.livekit.errorMessage.set('Meeting link copied to clipboard!');
    this.clearErrorSoon();
  }

  toggleParticipants() {
    this.showParticipantsList.set(!this.showParticipantsList());
  }

  async connect() {
    if (!this.identity() || !this.room()) {
      this.livekit.errorMessage.set('Please enter your name and room name.');
      this.clearErrorSoon();
      return;
    }

    try {
      this.hasLeft.set(false);
      this.showPopup.set(false);
      
      const resp = await fetch(`${this.backendUrl()}/token?room=${this.room()}&identity=${this.identity()}`);
      const data = await resp.json();
      
      if (!data.token) {
        throw new Error('No token returned from server');
      }

      this.token.set(data.token);
      if (data.url) this.url.set(data.url);

      await this.livekit.connect(this.url(), this.token());
      
      this.livekit.isMicEnabled.set(true);
      this.livekit.isCamEnabled.set(false);
      this.isScreenSharing.set(false);
    } catch (error: any) {
      this.showPopup.set(true);
      this.clearErrorSoon();
    }
  }

  async startInstantMeeting() {
    if (!this.identity()) {
      this.livekit.errorMessage.set('Please enter your name.');
      this.clearErrorSoon();
      return;
    }

    if (!this.room()) {
      const randomRoom = `inst-${Math.floor(Math.random() * 10000)}`;
      this.room.set(randomRoom);
    }
    
    await this.connect();
  }

  private clearErrorSoon() {
    setTimeout(() => {
      this.livekit.errorMessage.set(null);
    }, 5000);
  }

  async toggleMic() {
    await this.livekit.toggleMicrophone(this.isMuted()); 
  }

  async toggleCamera() {
    await this.livekit.toggleCamera(this.isCameraOff());
  }

  async toggleScreen() {
    try {
      const nextState = !this.isScreenSharing();
      await this.livekit.toggleScreenShare(nextState);
      this.isScreenSharing.set(nextState);
    } catch (e: any) {
      // If the user cancelled, LiveKit/Browser throws an error.
      // We catch it here so 'isScreenSharing' stays false.
      console.log('Screen share cancelled or failed:', e.message);
      this.isScreenSharing.set(this.livekit.room.localParticipant.isScreenShareEnabled);
    }
  }

  async leave() {
    await this.livekit.disconnect();
    this.hasLeft.set(true);
    this.isScreenSharing.set(false);
  }

  rejoin() {
    this.hasLeft.set(false);
    this.showPopup.set(true);
  }
}
