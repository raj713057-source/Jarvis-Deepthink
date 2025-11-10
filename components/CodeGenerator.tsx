import React, { useState, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { BrainCircuitIcon, CodeIcon, EyeIcon, ExternalLinkIcon } from './Icons';

export const CodeGenerator: React.FC = () => {
    const [prompt, setPrompt] = useState<string>('');
    const [generatedCode, setGeneratedCode] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const iframeRef = useRef<HTMLIFrameElement>(null);

    const generateCode = async () => {
        if (!prompt.trim() || isLoading) return;

        setIsLoading(true);
        setError(null);
        setGeneratedCode('');

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-pro',
                contents: prompt,
                config: {
                    systemInstruction: `You are an expert web developer. Based on the user's request, generate a complete, single HTML file. This file must be self-contained. All CSS must be in a <style> tag and all JavaScript must be in a <script> tag within the HTML file. Do not use any external libraries unless explicitly asked. The code should be modern, clean, and functional. Output ONLY the raw HTML code inside a single markdown block.`,
                    thinkingConfig: { thinkingBudget: 32768 }
                },
            });
            
            let code = response.text.trim();
            // Extract code from markdown block if present
            const codeBlockRegex = /```html\s*([\s\S]*?)\s*```/;
            const match = code.match(codeBlockRegex);
            if (match && match[1]) {
                code = match[1];
            }

            setGeneratedCode(code);
        } catch (e: any) {
            setError(`An error occurred: ${e.message}`);
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const publishApp = () => {
        if (!generatedCode) return;
        try {
            const blob = new Blob([generatedCode], { type: 'text/html' });
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank', 'noopener,noreferrer');
        } catch (e) {
            setError('Could not open the app in a new tab.');
            console.error('Publishing error:', e);
        }
    };

    return (
        <div className="flex flex-col h-full max-h-[calc(100vh-150px)] gap-6">
            <div className="flex flex-col sm:flex-row gap-4">
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe the web application you want to build... e.g., 'a simple pomodoro timer' or 'a mortgage calculator'"
                    className="flex-grow bg-gray-800 border border-gray-700 rounded-md p-3 focus:ring-2 focus:ring-cyan-500 focus:outline-none transition-shadow min-h-[80px] sm:min-h-0"
                    rows={3}
                    disabled={isLoading}
                />
                <button
                    onClick={generateCode}
                    disabled={isLoading || !prompt.trim()}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-cyan-600 text-white font-semibold rounded-md hover:bg-cyan-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-300"
                >
                    {isLoading ? (
                        <>
                            <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
                            <span>Generating...</span>
                        </>
                    ) : (
                        <>
                            <BrainCircuitIcon className="w-5 h-5" />
                            <span>Generate with Thinking Mode</span>
                        </>
                    )}
                </button>
            </div>
            {error && <div className="text-red-500 bg-red-900/50 p-3 rounded-md">{error}</div>}
            <div className="flex-grow grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
                <div className="flex flex-col bg-gray-800 rounded-lg shadow-xl overflow-hidden">
                    <div className="flex items-center gap-2 p-3 bg-gray-900 border-b border-gray-700">
                        <CodeIcon className="w-5 h-5 text-cyan-400" />
                        <h3 className="font-semibold">Generated Code</h3>
                    </div>
                    <div className="p-1 flex-grow overflow-auto">
                        <pre className="h-full"><code className="text-sm font-mono text-gray-300 h-full block p-3">{generatedCode}</code></pre>
                    </div>
                </div>
                <div className="flex flex-col bg-gray-800 rounded-lg shadow-xl overflow-hidden">
                    <div className="flex items-center justify-between p-3 bg-gray-900 border-b border-gray-700">
                        <div className="flex items-center gap-2">
                            <EyeIcon className="w-5 h-5 text-cyan-400" />
                            <h3 className="font-semibold">Live Preview</h3>
                        </div>
                        <button
                            onClick={publishApp}
                            disabled={!generatedCode}
                            className="p-1 text-gray-400 rounded-md hover:bg-gray-700 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            title="Open in New Tab"
                            aria-label="Open live preview in a new tab"
                        >
                            <ExternalLinkIcon className="w-5 h-5" />
                        </button>
                    </div>
                    <div className="p-1 flex-grow bg-white">
                        <iframe
                            ref={iframeRef}
                            srcDoc={generatedCode}
                            title="Live Preview"
                            className="w-full h-full border-0"
                            sandbox="allow-scripts allow-forms"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
