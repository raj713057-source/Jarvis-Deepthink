import React, { useState, useRef, useCallback } from 'react';
// Fix: Removed LiveSession from import as it is not an exported member.
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
import { decode, encode, decodeAudioData, createBlob } from '../utils/audio';
import { MicrophoneIcon, StopCircleIcon, UserIcon, BotIcon, MessageCircleIcon } from './Icons';

// Fix: Added local LiveSession interface as it's not exported from the library.
interface LiveSession {
  sendRealtimeInput(input: { media: Blob }): void;
  close(): void;
}

interface Transcript {
  id: number;
  sender: 'user' | 'model';
  text: string;
}

export const Conversation: React.FC = () => {
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [status, setStatus] = useState<'idle' | 'listening' | 'processing' | 'error'>('idle');
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  
  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const microphoneStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  
  const currentInputTranscriptionRef = useRef('');
  const currentOutputTranscriptionRef = useRef('');
  const nextAudioStartTimeRef = useRef(0);
  const audioPlaybackSourcesRef = useRef(new Set<AudioBufferSourceNode>());

  const startConversation = useCallback(async () => {
    if (isSessionActive) return;
    
    try {
      setStatus('processing');
      setTranscripts([]);
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: 'You are Jarvis, a friendly and helpful AI assistant. Keep your responses concise and conversational.',
        },
        callbacks: {
          onopen: async () => {
            microphoneStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            const source = inputAudioContextRef.current!.createMediaStreamSource(microphoneStreamRef.current);
            mediaStreamSourceRef.current = source;

            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob: Blob = createBlob(inputData);
              sessionPromiseRef.current?.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
            
            setIsSessionActive(true);
            setStatus('listening');
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.outputTranscription) {
              currentOutputTranscriptionRef.current += message.serverContent.outputTranscription.text;
            }
            if (message.serverContent?.inputTranscription) {
              currentInputTranscriptionRef.current += message.serverContent.inputTranscription.text;
            }

            if (message.serverContent?.turnComplete) {
              const fullInput = currentInputTranscriptionRef.current.trim();
              const fullOutput = currentOutputTranscriptionRef.current.trim();
              
              setTranscripts(prev => {
                const newTranscripts = [...prev];
                if (fullInput) newTranscripts.push({ id: Date.now(), sender: 'user', text: fullInput });
                if (fullOutput) newTranscripts.push({ id: Date.now() + 1, sender: 'model', text: fullOutput });
                return newTranscripts;
              });

              currentInputTranscriptionRef.current = '';
              currentOutputTranscriptionRef.current = '';
            }

            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData) {
              const outputCtx = outputAudioContextRef.current;
              if (outputCtx) {
                const decodedAudio = decode(audioData);
                const audioBuffer = await decodeAudioData(decodedAudio, outputCtx, 24000, 1);
                
                nextAudioStartTimeRef.current = Math.max(nextAudioStartTimeRef.current, outputCtx.currentTime);
                
                const source = outputCtx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputCtx.destination);
                source.addEventListener('ended', () => {
                  audioPlaybackSourcesRef.current.delete(source);
                });
                
                source.start(nextAudioStartTimeRef.current);
                nextAudioStartTimeRef.current += audioBuffer.duration;
                audioPlaybackSourcesRef.current.add(source);
              }
            }

            if (message.serverContent?.interrupted) {
                for (const source of audioPlaybackSourcesRef.current.values()) {
                    source.stop();
                    audioPlaybackSourcesRef.current.delete(source);
                }
                nextAudioStartTimeRef.current = 0;
            }
          },
          onclose: () => {
            stopConversation(true);
          },
          onerror: (e: ErrorEvent) => {
            console.error(e);
            setStatus('error');
            stopConversation(true);
          }
        },
      });
    } catch (error) {
      console.error("Failed to start conversation:", error);
      setStatus('error');
    }
  }, [isSessionActive]);

  const stopConversation = useCallback((fromCallback = false) => {
    if (!fromCallback && sessionPromiseRef.current) {
      sessionPromiseRef.current.then(session => session.close());
    }

    microphoneStreamRef.current?.getTracks().forEach(track => track.stop());
    scriptProcessorRef.current?.disconnect();
    mediaStreamSourceRef.current?.disconnect();
    
    inputAudioContextRef.current?.close();
    outputAudioContextRef.current?.close();

    sessionPromiseRef.current = null;
    inputAudioContextRef.current = null;
    outputAudioContextRef.current = null;
    microphoneStreamRef.current = null;
    scriptProcessorRef.current = null;
    mediaStreamSourceRef.current = null;

    setIsSessionActive(false);
    setStatus('idle');
  }, []);

  return (
    <div className="bg-gray-800 rounded-lg shadow-xl p-4 sm:p-6 h-full flex flex-col max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold text-white">Live Conversation</h2>
        <div className="w-48 text-center">
            <button
                onClick={isSessionActive ? () => stopConversation() : startConversation}
                disabled={status === 'processing'}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 ${
                    isSessionActive 
                        ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500' 
                        : 'bg-cyan-600 hover:bg-cyan-700 focus:ring-cyan-500'
                } ${status === 'processing' ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
                {isSessionActive ? <StopCircleIcon className="w-5 h-5" /> : <MicrophoneIcon className="w-5 h-5" />}
                <span>{isSessionActive ? 'Stop Session' : 'Start Session'}</span>
            </button>
        </div>
      </div>

      <div className="bg-gray-900 rounded-md p-4 flex-grow overflow-y-auto min-h-[300px] max-h-[calc(100vh-250px)]">
        {transcripts.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <MessageCircleIcon className="w-16 h-16 mb-4"/>
            <p>Press 'Start Session' to begin a conversation.</p>
            {status === 'error' && <p className="text-red-500 mt-2">An error occurred. Please try again.</p>}
          </div>
        )}
        <div className="space-y-4">
          {transcripts.map((t) => (
            <div key={t.id} className={`flex items-start gap-3 ${t.sender === 'user' ? 'justify-end' : ''}`}>
                {t.sender === 'model' && (
                    <div className="bg-cyan-500 p-2 rounded-full"><BotIcon className="w-5 h-5 text-gray-900" /></div>
                )}
                <div className={`max-w-md px-4 py-2 rounded-lg ${t.sender === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-gray-700 text-gray-200 rounded-bl-none'}`}>
                  {t.text}
                </div>
                {t.sender === 'user' && (
                    <div className="bg-blue-500 p-2 rounded-full"><UserIcon className="w-5 h-5 text-white" /></div>
                )}
            </div>
          ))}
        </div>
      </div>
       <div className="text-center mt-4 text-sm text-gray-400 h-6">
            {status === 'listening' && <div className="flex items-center justify-center gap-2"><div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>Listening...</div>}
            {status === 'processing' && <p>Initializing session...</p>}
            {status === 'idle' && <p>Session ended.</p>}
        </div>
    </div>
  );
};