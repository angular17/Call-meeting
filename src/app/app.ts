import { Component, inject, signal, ChangeDetectionStrategy, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LivekitService } from './services/livekit.service';
import { ParticipantComponent } from './components/participant.component';
import { ConnectionState, Participant } from 'livekit-client';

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

  public backendUrl = signal(globalThis.location.origin.includes('localhost:4200') ? 'http://localhost:3000' : globalThis.location.origin);
  public url = signal('wss://web-rtc-syiepkib.livekit.cloud');
  public room = signal('Amplify');
  public identity = signal('');
  public token = signal('');
  
  public connectionState = this.livekit.connectionState;
  
  // Use the allParticipants signal directly from the service
  public participants = computed(() => {
    const all = this.livekit.allParticipants();
    
    // Sort: Hosts always first, then by join time
    return [...all].sort((a, b) => {
      const aIsHost = a.identity.toLowerCase().includes('host');
      const bIsHost = b.identity.toLowerCase().includes('host');
      
      if (aIsHost && !bIsHost) return -1;
      if (!aIsHost && bIsHost) return 1;

      const aTime = a.joinedAt?.getTime() || Date.now();
      const bTime = b.joinedAt?.getTime() || Date.now();
      return aTime - bTime;
    });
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
      this.livekit.isCamEnabled.set(true);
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
    this.isScreenSharing.set(!this.isScreenSharing());
    await this.livekit.toggleScreenShare(this.isScreenSharing());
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
