
import React, { useState } from 'react';
import { Conversation } from './components/Conversation';
import { CodeGenerator } from './components/CodeGenerator';
import { BrainCircuitIcon, MessageCircleIcon } from './components/Icons';

type Tab = 'conversation' | 'code-generator';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('conversation');

  const tabClasses = (tabName: Tab) => 
    `flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-t-lg transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-cyan-400 ${
      activeTab === tabName
        ? 'bg-gray-800 border-b-2 border-cyan-400 text-white'
        : 'text-gray-400 hover:bg-gray-800/50 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans flex flex-col">
      <header className="bg-gray-900/80 backdrop-blur-sm sticky top-0 z-10 border-b border-gray-700">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <h1 className="text-2xl font-bold text-white tracking-wider">
              <span className="text-cyan-400">J</span>arvis <span className="text-cyan-400">AI</span> Assistant
            </h1>
            <nav className="flex space-x-2">
              <button onClick={() => setActiveTab('conversation')} className={tabClasses('conversation')}>
                <MessageCircleIcon className="h-5 w-5" />
                Live Conversation
              </button>
              <button onClick={() => setActiveTab('code-generator')} className={tabClasses('code-generator')}>
                <BrainCircuitIcon className="h-5 w-5" />
                Jarvis Coder
              </button>
            </nav>
          </div>
        </div>
      </header>
      
      <main className="flex-grow container mx-auto p-4 sm:p-6 lg:p-8">
        {activeTab === 'conversation' && <Conversation />}
        {activeTab === 'code-generator' && <CodeGenerator />}
      </main>
    </div>
  );
};

export default App;
