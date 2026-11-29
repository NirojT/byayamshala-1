import type { Client } from "@stomp/stompjs";
import { ChatApiError, chatApi } from "./api";
import { WS_URL } from "./config";
import type { RealtimeEvent } from "./types";

export type ConnectionStatus = "off" | "connecting" | "live" | "retrying";

type Handlers = {
  onEvent: (event: RealtimeEvent) => void;
  onStatus: (status: ConnectionStatus) => void;
  /** Connected (again): fetch anything missed while away. */
  onConnected: () => void;
  /** The backend no longer knows this chat (deleted, or a stale token). */
  onSessionGone: () => void;
};

/**
 * The visitor's live connection: STOMP over WebSocket to the backend. Every (re)connect fetches a fresh single-use
 * ticket with the visitor token; the token itself never goes over the socket. The library loads only when a chat
 * exists, so it never weighs on the landing page's first paint. Returns a function that closes it.
 */
export function connectRealtime(token: string, handlers: Handlers): () => void {
  if (!WS_URL) return () => {};
  let client: Client | null = null;
  let stopped = false;

  void import("@stomp/stompjs").then(({ Client: StompClient, ReconnectionTimeMode }) => {
    if (stopped) return;
    client = new StompClient({
      brokerURL: WS_URL,
      reconnectDelay: 3000,
      reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
      maxReconnectDelay: 60000,
      heartbeatIncoming: 20000,
      heartbeatOutgoing: 20000,
      beforeConnect: async (self) => {
        handlers.onStatus("connecting");
        try {
          const ticket = await chatApi.ticket(token);
          self.connectHeaders = { ticket: ticket.ticket };
        } catch (e) {
          if (e instanceof ChatApiError && (e.status === 401 || e.status === 404)) {
            stopped = true;
            void self.deactivate();
            handlers.onSessionGone();
            return;
          }
          // Backend unreachable: this connect fails and the next retry asks again.
          self.connectHeaders = {};
        }
      },
      onConnect: () => {
        handlers.onStatus("live");
        client?.subscribe("/user/queue/events", (frame) => {
          try {
            handlers.onEvent(JSON.parse(frame.body) as RealtimeEvent);
          } catch {
            // not an event
          }
        });
        handlers.onConnected();
      },
      onWebSocketClose: () => {
        if (!stopped) handlers.onStatus("retrying");
      },
      onStompError: () => handlers.onStatus("retrying"),
    });
    client.activate();
  });

  return () => {
    stopped = true;
    void client?.deactivate();
    handlers.onStatus("off");
  };
}
