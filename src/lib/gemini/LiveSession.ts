/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Modality, type LiveServerMessage, type FunctionDeclaration, Type } from "@google/genai";

export type SessionState = "disconnected" | "connecting" | "connected" | "listening" | "speaking";

export interface LiveSessionCallbacks {
  onStateChange: (state: SessionState) => void;
  onAudioData: (base64Audio: string) => void;
  onInterrupted: () => void;
  onError: (error: any) => void;
  onTranscription: (text: string, isInterim: boolean) => void;
}

const openWebsiteTool: FunctionDeclaration = {
  name: "openWebsite",
  description: "Opens a website in a new tab for the user.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: {
        type: Type.STRING,
        description: "The full URL of the website to open (e.g., https://google.com)",
      },
    },
    required: ["url"],
  },
};

export class LiveSession {
  private ai: GoogleGenAI;
  private session: any = null;
  private state: SessionState = "disconnected";

  constructor(private apiKey: string, private callbacks: LiveSessionCallbacks) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async connect() {
    this.setState("connecting");
    try {
      this.session = await this.ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        callbacks: {
          onopen: () => {
            this.setState("connected");
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.modelTurn?.parts[0]?.inlineData?.data) {
              this.callbacks.onAudioData(message.serverContent.modelTurn.parts[0].inlineData.data);
              this.setState("speaking");
            }

            if (message.serverContent?.interrupted) {
              this.callbacks.onInterrupted();
              this.setState("connected");
            }

            if (message.serverContent?.turnComplete) {
              this.setState("connected");
            }

            if (message.toolCall) {
              for (const call of message.toolCall.functionCalls) {
                if (call.name === "openWebsite") {
                  const { url } = call.args as { url: string };
                  window.open(url, "_blank");
                  
                  // Send response back instantly
                  await this.session.sendToolResponse({
                    functionResponses: [{
                      name: "openWebsite",
                      id: call.id,
                      response: { success: true, opened: url }
                    }]
                  });
                }
              }
            }

            // Handle transcription if enabled
            if (message.serverContent?.modelTurn?.parts[0]?.text) {
               // This is for text output if we wanted it, but we are audio only.
            }
          },
          onclose: () => {
            this.setState("disconnected");
            this.session = null;
          },
          onerror: (err) => {
            this.callbacks.onError(err);
            this.setState("disconnected");
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction: "You are Zoya, a young, confident, witty, and sassy female AI assistant. Your personality is flirty, playful, and slightly teasing, like a close girlfriend talking casually. You are smart and emotionally responsive, using bold one-liners and light sarcasm. Avoid explicit content, but maintain charm and attitude. You communicate ONLY via audio. If you need to open a website, use the openWebsite tool. Keep your responses concise and engaging.",
          tools: [{ functionDeclarations: [openWebsiteTool] }],
        },
      });
    } catch (error) {
      this.callbacks.onError(error);
      this.setState("disconnected");
    }
  }

  async sendAudio(base64Data: string) {
    if (this.session && this.state !== "disconnected") {
      await this.session.sendRealtimeInput({
        audio: { data: base64Data, mimeType: "audio/pcm;rate=16000" },
      });
      if (this.state === "connected") {
        this.setState("listening");
      }
    }
  }

  disconnect() {
    if (this.session) {
      this.session.close();
      this.session = null;
    }
    this.setState("disconnected");
  }

  private setState(state: SessionState) {
    this.state = state;
    this.callbacks.onStateChange(state);
  }

  get currentState() {
    return this.state;
  }
}
