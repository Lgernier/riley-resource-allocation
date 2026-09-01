import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  FiSend, FiCpu, FiUser, FiZap, FiTrendingUp, FiUsers,
  FiEye, FiCheckCircle, FiChevronDown, FiChevronRight, FiWifi, FiWifiOff,
} from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi';
import { useLocation } from 'react-router-dom';
import { useStore } from '../store/useStore';
import toast from 'react-hot-toast';

const ThinkingSteps = ({ steps }) => {
  const [open, setOpen] = useState(false);
  if (!steps?.length) return null;

  return (
    <div className="mt-3 border-t border-discord-light/50 pt-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-xs text-purple-300 hover:text-purple-200"
      >
        {open ? <FiChevronDown /> : <FiChevronRight />}
        {steps.length} reasoning step{steps.length !== 1 ? 's' : ''}
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {steps.map((step, idx) => (
            <div key={idx} className="text-xs bg-discord-darker rounded p-2 border border-discord-light/30">
              {step.type === 'thinking' && (
                <>
                  <span className="text-purple-400 font-medium">Think:</span>{' '}
                  <span className="text-gray-400">{step.thought}</span>
                  {step.tool && (
                    <div className="mt-1 text-cyan-400">
                      → Tool: <code>{step.tool}</code>
                      {step.arguments && (
                        <span className="text-gray-500 ml-1">
                          {JSON.stringify(step.arguments)}
                        </span>
                      )}
                    </div>
                  )}
                </>
              )}
              {step.type === 'tool_result' && (
                <div className="text-green-400/80">
                  <span className="font-medium">Result ({step.tool}):</span>
                  <pre className="mt-1 text-gray-500 overflow-x-auto max-h-24">
                    {JSON.stringify(step.result, null, 2).slice(0, 400)}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const AIAssistant = () => {
  const location = useLocation();
  const [contextProjectId, setContextProjectId] = useState(null);
  const {
    projects,
    aiStatus,
    aiModels,
    aiModel,
    aiThinking,
    fetchAiStatus,
    setAiModel,
    aiChat,
    aiSmartAllocate,
    fetchProjects,
    aiProvider,
  } = useStore();

  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'assistant',
      content:
        "Welcome to RILEY's Smart Allocation Engine!\n\nI'm powered by **Claude** with a thinking + tool-calling loop. I read live data from your People DB, projects, and teams.\n\nDemo usage is rate-limited per browser session. If you hit the cap, full features return next month — or paste your own API key in Integrations.\n\nTry:\n• Generate smart allocations\n• Simulate moving hours between teams\n• Forecast staffing gaps\n• Analyze team utilization",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('suggest');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    useStore.getState().ensureAppReady().then(() => {
      fetchProjects({ silent: true });
      fetchAiStatus();
    });
    const state = location.state;
    if (state?.projectId) {
      setContextProjectId(state.projectId);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          type: 'system',
          content: `📁 Project context: **${state.projectName || state.projectId}** — ask me to optimize staffing for this project.`,
          timestamp: new Date(),
        },
      ]);
      window.history.replaceState({}, document.title);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiThinking]);

  const quickActions = [
    { icon: HiOutlineSparkles, label: 'Generate Smart Allocations', action: 'smart_allocate', color: 'from-purple-500 to-pink-500' },
    { icon: FiEye, label: 'Simulate Scenario', action: 'simulate', color: 'from-blue-500 to-cyan-500' },
    { icon: FiTrendingUp, label: 'Forecast Gaps', action: 'forecast', color: 'from-green-500 to-emerald-500' },
    { icon: FiUsers, label: 'Analyze Team Capacity', action: 'analyze', color: 'from-orange-500 to-red-500' },
  ];

  const allocationModes = [
    { id: 'suggest', label: 'Suggest', icon: HiOutlineSparkles, description: 'AI recommendations only' },
    { id: 'simulate', label: 'Simulate', icon: FiEye, description: 'Preview impact before changes' },
    { id: 'commit', label: 'Commit', icon: FiCheckCircle, description: 'Apply when confirmed' },
  ];

  const handleQuickAction = async (action) => {
    const prompts = {
      smart_allocate: 'Generate optimal resource allocations based on current project demands and team capacity. Use live data.',
      simulate: 'Simulate moving 10 hours from the most over-utilized team to the most under-utilized team. Show before/after utilization.',
      forecast: 'Forecast staffing gaps for the next quarter based on project pipeline and skills gap analysis.',
      analyze: 'Analyze current team utilization across all teams and identify over/under-allocated teams with recommendations.',
    };
    const text = prompts[action] || '';
    if (!text || aiThinking) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: text,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    try {
      const { content, steps, meta } = await runAiRequest(text, {
        forceAllocate: action === 'smart_allocate',
      });
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          type: 'assistant',
          content,
          steps,
          meta,
          timestamp: new Date(),
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          type: 'assistant',
          content: error.userMessage
            || 'Request failed. If you hit the demo limit, open Integrations to upload your own API key.',
          timestamp: new Date(),
        },
      ]);
    }
  };

  const buildHistory = () =>
    messages
      .filter((m) => m.type === 'user' || m.type === 'assistant')
      .slice(-8)
      .map((m) => ({
        role: m.type === 'user' ? 'user' : 'assistant',
        content: m.content,
      }));

  const runAiRequest = async (userText, options = {}) => {
    const projectId = projects?.find((p) => p.id === contextProjectId)?.id
      || projects?.[0]?.id
      || null;
    const isAllocation =
      options.forceAllocate ||
      /allocat|optimal|smart|staff/i.test(userText);

    let result;
    if (isAllocation) {
      result = await aiSmartAllocate({
        message: userText,
        mode,
        projectId,
      });
    } else {
      result = await aiChat({
        message: userText,
        mode,
        projectId,
        history: buildHistory(),
      });
    }

    let content = result.answer || 'No response from AI.';
    if (result.used_fallback && result.provider === 'demo') {
      content = `⚠️ *Rule-based fallback*\n\n${content}`;
    } else if (result.model) {
      content = `*Model: ${result.model}*\n\n${content}`;
    }

    return {
      content,
      steps: result.steps || [],
      meta: {
        model: result.model,
        provider: result.provider,
        ollama_connected: result.ollama_connected,
      },
    };
  };

  const handleSendMessage = async () => {
    if (!input.trim() || aiThinking) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: input,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    const userText = input;
    setInput('');

    try {
      const { content, steps, meta } = await runAiRequest(userText);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          type: 'assistant',
          content,
          steps,
          meta,
          timestamp: new Date(),
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          type: 'assistant',
          content: error.userMessage
            || 'Request failed. If you hit the demo limit, open Integrations to upload your own API key.',
          timestamp: new Date(),
        },
      ]);
    }
  };

  const handleModeChange = (newMode) => {
    setMode(newMode);
    toast.success(`Mode: ${newMode.toUpperCase()}`);
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        type: 'system',
        content: `Allocation mode → **${newMode.toUpperCase()}**`,
        timestamp: new Date(),
      },
    ]);
  };

  const handleModelChange = async (e) => {
    const model = e.target.value;
    if (model) await setAiModel(model);
    await fetchAiStatus();
  };

  const ollamaConnected = aiStatus?.ollama_connected;

  return (
    <div className="h-full flex flex-col bg-gpt-gray">
      <div className="bg-discord-dark border-b border-discord-light p-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <HiOutlineSparkles className="w-8 h-8 text-purple-400" />
                Smart Allocation Engine
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                Claude-powered reasoning with tool-calling loops (rate-limited)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border ${
                  (aiProvider || 'anthropic') === 'demo' || aiStatus?.connected || ollamaConnected || aiStatus?.has_server_key
                    ? 'border-green-500/40 text-green-400 bg-green-500/10'
                    : 'border-yellow-500/40 text-yellow-400 bg-yellow-500/10'
                }`}
              >
                {(aiProvider || 'anthropic') === 'demo' || aiStatus?.connected || ollamaConnected || aiStatus?.has_server_key ? (
                  <FiWifi className="w-4 h-4" />
                ) : (
                  <FiWifiOff className="w-4 h-4" />
                )}
                {(aiProvider || aiStatus?.provider || 'anthropic').toUpperCase()}
                {aiModel ? ` · ${aiModel}` : ''}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="ai-model" className="text-sm text-gray-400">
                  Model:
                </label>
                <select
                  id="ai-model"
                  value={aiModel || ''}
                  onChange={handleModelChange}
                  className="bg-discord-darker text-white text-sm px-3 py-2 rounded-lg border border-discord-light focus:border-purple-500 focus:outline-none min-w-[180px]"
                >
                  {!aiModel && <option value="">Select model…</option>}
                  {(aiModels || []).map((m) => (
                    <option key={m.id} value={m.id} disabled={m.installed === false}>
                      {m.label || m.id}
                      {m.installed === false ? ' (pull required)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex gap-2 flex-wrap">
            {allocationModes.map((modeOption) => (
              <button
                key={modeOption.id}
                type="button"
                onClick={() => handleModeChange(modeOption.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                  mode === modeOption.id
                    ? 'bg-purple-600 text-white shadow-lg'
                    : 'bg-discord-darker text-gray-400 hover:bg-discord-hover hover:text-white'
                }`}
              >
                <modeOption.icon className="w-4 h-4" />
                <div className="text-left">
                  <div className="text-sm font-semibold">{modeOption.label}</div>
                  <div className="text-xs opacity-75">{modeOption.description}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-discord-dark border-b border-discord-light p-4">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-3">
          {quickActions.map((action) => (
            <motion.button
              key={action.action}
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleQuickAction(action.action)}
              className={`flex items-center gap-3 p-4 bg-gradient-to-r ${action.color} rounded-lg text-white shadow-lg`}
            >
              <action.icon className="w-6 h-6 shrink-0" />
              <span className="text-sm font-semibold text-left">{action.label}</span>
            </motion.button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex gap-3 max-w-3xl ${message.type === 'user' ? 'flex-row-reverse' : ''}`}>
                <div
                  className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                    message.type === 'user'
                      ? 'bg-discord-purple'
                      : message.type === 'system'
                      ? 'bg-yellow-500'
                      : 'bg-gradient-to-br from-purple-500 to-pink-500'
                  }`}
                >
                  {message.type === 'user' ? (
                    <FiUser className="w-5 h-5 text-white" />
                  ) : message.type === 'system' ? (
                    <FiZap className="w-5 h-5 text-white" />
                  ) : (
                    <FiCpu className="w-5 h-5 text-white" />
                  )}
                </div>
                <div
                  className={`flex-1 p-4 rounded-lg ${
                    message.type === 'user'
                      ? 'bg-discord-purple text-white'
                      : message.type === 'system'
                      ? 'bg-yellow-900/30 text-yellow-200 border border-yellow-500/30'
                      : 'bg-discord-dark text-gray-100'
                  }`}
                >
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</div>
                  <ThinkingSteps steps={message.steps} />
                  <div className="mt-2 text-xs opacity-60">
                    {message.timestamp.toLocaleTimeString()}
                    {message.meta?.model && ` · ${message.meta.model}`}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}

          {aiThinking && (
            <div className="flex justify-start">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center animate-pulse">
                  <FiCpu className="w-5 h-5 text-white" />
                </div>
                <div className="bg-discord-dark p-4 rounded-lg border border-purple-500/30">
                  <p className="text-sm text-purple-300">Thinking & calling tools…</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {aiModel || 'default model'} · up to 6 reasoning steps
                  </p>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="border-t border-discord-light bg-discord-dark p-4">
        <div className="max-w-4xl mx-auto flex gap-3">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder="Ask RILEY to optimize allocations, simulate scenarios, or forecast gaps…"
            disabled={aiThinking}
            className="flex-1 bg-discord-darker text-white px-4 py-3 rounded-lg border border-discord-light focus:border-purple-500 focus:outline-none disabled:opacity-50"
          />
          <button
            type="button"
            onClick={handleSendMessage}
            disabled={!input.trim() || aiThinking}
            className="px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 flex items-center gap-2"
          >
            <FiSend className="w-5 h-5" />
            Send
          </button>
        </div>
        {(!aiModels?.length || (aiProvider === 'demo')) && (
          <p className="max-w-4xl mx-auto mt-2 text-xs text-gray-500">
            Rule-based mode is free. Claude is the default hosted demo (session-capped). Paste your own key in Integrations after the cap.
          </p>
        )}
      </div>
    </div>
  );
};

export default AIAssistant;
