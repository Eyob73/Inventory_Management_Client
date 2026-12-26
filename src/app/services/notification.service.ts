import { Injectable, signal, computed, inject, OnDestroy, effect, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AppNotification } from '../models/notification.model';
import { environment } from '../../environments/environment';
import { AuthService } from './auth';
import { PermissionStore } from '../store/permission.store';
import * as signalR from '@microsoft/signalr';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class NotificationService implements OnDestroy {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private ngZone = inject(NgZone);
  private swPush = inject(SwPush);
  private permissionStore = inject(PermissionStore);

  private baseUrl = `${environment.apiUrl}/Notifications`;
  private hubConnection: signalR.HubConnection | null = null;

  private notificationsSignal = signal<AppNotification[]>([]);

  readonly notifications = this.notificationsSignal.asReadonly();

  readonly unreadCount = computed(() => {
    return this.notificationsSignal().filter((n) => !n.read).length;
  });

  constructor() {
    effect(() => {
      const user = this.authService.currentUser();
      if (user) {
        this.loadInitialData();
        this.startSignalRConnection();
      } else {
        this.stopSignalRConnection();
        this.clearAll();
        this.unsubscribePush();
      }
    });
  }

  private loadInitialData() {
    this.http.get<AppNotification[]>(this.baseUrl, { withCredentials: true }).subscribe({
      next: (data) => this.notificationsSignal.set(data),
      error: (err) => console.error('Error loading notifications', err)
    });
  }

  private startSignalRConnection() {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      return;
    }

    const hubUrl = environment.apiUrl.replace('/api', '') + '/hubs/notifications';

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => this.authService.getToken() || '',
        withCredentials: true
      })
      // .configureLogging(signalR.LogLevel.None)
      .withAutomaticReconnect()
      .build();

    this.hubConnection.on('ReceiveNotification', (notification: AppNotification) => {
      this.ngZone.run(() => {
        this.notificationsSignal.update(items => [notification, ...items]);
        this.showNativeNotification(notification);
      });
    });

    this.hubConnection.on('PermissionsUpdated', () => {
      this.ngZone.run(() => {
        this.permissionStore.refreshSilently();
      });
    });

    this.hubConnection.start()
      .then(() => {
        console.log('SignalR Notifications Connected');
      })
      .catch(err => console.error('Error starting SignalR connection', err));
  }

  public async requestNotificationPermission() {
    try {
      if (this.swPush.isEnabled) {
        const sub = await this.swPush.requestSubscription({
          serverPublicKey: environment.vapidPublicKey
        });
        
        console.log('Got Push Subscription:', sub);
        
        // Send to backend
        this.http.post(`${environment.apiUrl}/PushSubscriptions/subscribe`, sub, { withCredentials: true })
          .subscribe({
            next: () => console.log('Successfully saved push subscription on server.'),
            error: (err) => console.error('Failed to save push subscription', err)
          });
      } else {
        console.warn('Service workers are disabled or not supported by this browser. Falling back to basic notifications.');
        if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
          await Notification.requestPermission();
        }
      }
    } catch (err) {
      console.error('Could not subscribe to notifications', err);
    }
  }

  public async unsubscribePush(): Promise<void> {
    try {
      let subPayload: any = null;

      // 1. Check native browser push manager for active subscription
      if (typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          const activeSub = await reg?.pushManager?.getSubscription();
          if (activeSub) {
            subPayload = activeSub.toJSON ? activeSub.toJSON() : null;
            if (!subPayload) {
              subPayload = { endpoint: activeSub.endpoint };
            } else if (!subPayload.endpoint) {
              subPayload.endpoint = activeSub.endpoint;
            }
          }
        } catch (e) {
          console.warn('Could not inspect native push subscription:', e);
        }
      }

      // 2. Fallback check via Angular SwPush subscription observable
      if (!subPayload?.endpoint && this.swPush.isEnabled) {
        try {
          const swSub = await Promise.race([
            firstValueFrom(this.swPush.subscription),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000))
          ]);
          if (swSub) {
            subPayload = (swSub as any).toJSON ? (swSub as any).toJSON() : swSub;
            if (!subPayload.endpoint && (swSub as any).endpoint) {
              subPayload.endpoint = (swSub as any).endpoint;
            }
          }
        } catch (e) {
          console.warn('Could not retrieve swPush subscription:', e);
        }
      }

      // 3. Inform backend to delete subscription record so pushes are never dispatched to this device
      if (subPayload?.endpoint) {
        try {
          await firstValueFrom(
            this.http.post(`${environment.apiUrl}/PushSubscriptions/unsubscribe`, subPayload, { withCredentials: true })
              .pipe(catchError((err) => {
                console.warn('Backend push unsubscribe error (safe to ignore if already deleted):', err);
                return of(null);
              }))
          );
        } catch (err) {
          console.warn('Error sending unsubscribe to backend:', err);
        }
      }

      // 4. Unsubscribe the browser push manager
      if (typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          const activeSub = await reg?.pushManager?.getSubscription();
          if (activeSub) {
            await activeSub.unsubscribe();
          }
        } catch (e) {
          console.warn('Native push manager unsubscription failed:', e);
        }
      }

      // 5. Unsubscribe via Angular SwPush as well
      if (this.swPush.isEnabled) {
        try {
          await this.swPush.unsubscribe();
        } catch (e) {
          // Ignore if already unsubscribed
        }
      }

      console.log('Push notifications successfully unsubscribed for device.');
    } catch (err) {
      console.error('Error during unsubscribePush:', err);
    }
  }

  private showNativeNotification(notification: AppNotification) {
    if (this.swPush.isEnabled) {
      // Angular PWA Service Worker handles Web Push automatically!
      return; 
    }

    if ('Notification' in window && Notification.permission === 'granted') {
      const options: NotificationOptions = {
        body: notification.message,
      };
      new Notification(notification.title || 'Inventory Update', options);
    }
  }

  private stopSignalRConnection() {
    if (this.hubConnection) {
      this.hubConnection.stop();
      this.hubConnection = null;
    }
  }

  markAsRead(id: string): void {
    const notif = this.notificationsSignal().find(n => n.id === id);
    if (!notif || notif.read) return;

    this.notificationsSignal.update((items) =>
      items.map((n) => (n.id === id ? { ...n, read: true } : n))
    );

    this.http.put(`${this.baseUrl}/${id}/read`, {}, { withCredentials: true }).subscribe({
      error: (err) => {
        console.error('Error marking as read', err);
        this.notificationsSignal.update((items) =>
          items.map((n) => (n.id === id ? { ...n, read: false } : n))
        );
      }
    });
  }

  markAllAsRead(): void {
    if (this.unreadCount() === 0) return;

    this.notificationsSignal.update((items) =>
      items.map((n) => ({ ...n, read: true }))
    );

    this.http.put(`${this.baseUrl}/read-all`, {}, { withCredentials: true }).subscribe({
      error: (err) => console.error('Error marking all as read', err)
    });
  }

  removeNotification(id: string): void {
    this.notificationsSignal.update((items) =>
      items.filter((n) => n.id !== id)
    );

    this.http.delete(`${this.baseUrl}/${id}`, { withCredentials: true }).subscribe({
      error: (err) => console.error('Error deleting notification', err)
    });
  }

  clearAll(): void {
    this.notificationsSignal.set([]);
  }

  ngOnDestroy() {
    this.stopSignalRConnection();
  }
}
