import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  FiLink, FiCheck, FiSettings, FiRefreshCw, FiLock,
  FiMail, FiCpu, FiWifi, FiWifiOff, FiSlack, FiKey, FiEye, FiEyeOff,
} from 'react-icons/fi';
import { SiJira, SiConfluence, SiMicrosoftoutlook, SiGoogledrive, SiNotion, SiAsana } from 'react-icons/si';
import toast from 'react-hot-toast';
import { useStore } from '../store/useStore';
import {
  getUserApiKey,
  setUserApiKey,
  clearUserApiKey,
  getAiProvider,
  setAiProvider as saveProviderLocal,
} from '../services/aiSettings';
import { API_URL } from '../services/api';

const Integrations = () => {
  const [connecting, setConnecting] = useState(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [hasKey, setHasKey] = useState(!!getUserApiKey());
  const {
    aiStatus,
    aiModels,
    aiModel,
    aiProvider,
    fetchAiStatus,
    setAiModel,
    setAiProvider,
  } = useStore();

  useEffect(() => {
    const localProvider = getAiProvider();
    if (localProvider) {
      saveProviderLocal(localProvider);
    }
    fetchAiStatus();
    setApiKeyInput(getUserApiKey());
    setHasKey(!!getUserApiKey());
  }, []);

  const ollamaConnected = aiStatus?.ollama_connected;
  const provider = aiProvider || aiStatus?.provider || 'anthropic';
  const providers = aiStatus?.providers || [
    { id: 'anthropic', label: 'Claude (hosted)', needs_key: false },
    { id: 'demo', label: 'Rule-based (no LLM)', needs_key: false },
    { id: 'openai', label: 'OpenAI (BYOK)', needs_key: true },
    { id: 'groq', label: 'Groq (BYOK)', needs_key: true },
    { id: 'ollama', label: 'Ollama (local)', needs_key: false },
  ];

  const handleProviderChange = async (next) => {
    await setAiProvider(next);
  };

  const handleSaveKey = () => {
    if (!apiKeyInput.trim()) {
      toast.error('Paste an API key first');
      return;
    }
    setUserApiKey(apiKeyInput.trim());
    setHasKey(true);
    toast.success('API key saved for this browser session only');
    fetchAiStatus();
  };

  const handleClearKey = () => {
    clearUserApiKey();
    setApiKeyInput('');
    setHasKey(false);
    toast.success('API key cleared');
  };

  const integrations = [
    {
      id: 'jira',
      name: 'Jira',
      icon: SiJira,
      description: 'Sync tasks and projects with Jira boards',
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10',
      borderColor: 'border-blue-500/30',
      status: 'coming-soon',
      features: ['Task sync', 'Project import', 'Status updates', 'Comments'],
    },
    {
      id: 'google-drive',
      name: 'Google Drive',
      icon: SiGoogledrive,
      description: 'Access and manage project documents',
      color: 'text-green-500',
      bgColor: 'bg-green-500/10',
      borderColor: 'border-green-500/30',
      status: 'coming-soon',
      features: ['Document storage', 'File sharing', 'Version control'],
    },
    {
      id: 'gmail',
      name: 'Gmail',
      icon: FiMail,
      description: 'Send automated notifications and updates',
      color: 'text-red-500',
      bgColor: 'bg-red-500/10',
      borderColor: 'border-red-500/30',
      status: 'coming-soon',
      features: ['Email notifications', 'Task assignments', 'Daily digests'],
    },
    {
      id: 'outlook',
      name: 'Microsoft Outlook',
      icon: SiMicrosoftoutlook,
      description: 'Integrate with Outlook calendar and email',
      color: 'text-blue-600',
      bgColor: 'bg-blue-600/10',
      borderColor: 'border-blue-600/30',
      status: 'coming-soon',
      features: ['Calendar sync', 'Email integration', 'Meeting scheduler'],
    },
    {
      id: 'confluence',
      name: 'Confluence',
      icon: SiConfluence,
      description: 'Link documentation and knowledge base',
      color: 'text-blue-400',
      bgColor: 'bg-blue-400/10',
      borderColor: 'border-blue-400/30',
      status: 'coming-soon',
      features: ['Wiki integration', 'Documentation', 'Knowledge base'],
    },
    {
      id: 'slack',
      name: 'Slack',
      icon: FiSlack,
      description: 'Real-time team communication and alerts',
      color: 'text-purple-500',
      bgColor: 'bg-purple-500/10',
      borderColor: 'border-purple-500/30',
      status: 'coming-soon',
      features: ['Real-time alerts', 'Team channels', 'Direct messages'],
    },
    {
      id: 'asana',
      name: 'Asana',
      icon: SiAsana,
      description: 'Project management and task tracking',
      color: 'text-orange-500',
      bgColor: 'bg-orange-500/10',
      borderColor: 'border-orange-500/30',
      status: 'coming-soon',
      features: ['Task management', 'Project tracking', 'Team collaboration'],
    },
    {
      id: 'notion',
      name: 'Notion',
      icon: SiNotion,
      description: 'All-in-one workspace for notes and docs',
      color: 'text-gray-400',
      bgColor: 'bg-gray-400/10',
      borderColor: 'border-gray-400/30',
      status: 'coming-soon',
      features: ['Notes & docs', 'Databases', 'Kanban boards'],
    },
  ];

  const handleConnect = (integration) => {
    if (integration.status === 'coming-soon') {
      toast.error(`${integration.name} integration coming soon!`);
      return;
    }
    setConnecting(integration.id);
    setTimeout(() => {
      toast.success(`${integration.name} connected successfully!`);
      setConnecting(null);
    }, 1500);
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white mb-2">Integrations</h1>
        <p className="text-gray-400">
          Default AI is Claude (hosted). Rule-based mode remains available as a free fallback. Optional BYOK for OpenAI/Groq.
        </p>
      </div>

      {/* AI Provider / BYOK panel */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 bg-gradient-to-r from-purple-900/30 to-indigo-900/20 rounded-xl p-6 border border-purple-500/30"
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
            <FiCpu className="h-6 w-6 text-purple-400" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              AI Provider
              {provider === 'anthropic' && aiStatus?.has_server_key ? (
                <span className="text-xs bg-teal-500/20 text-teal-300 px-2 py-0.5 rounded">Hosted</span>
              ) : provider === 'demo' ? (
                <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded">Free</span>
              ) : (
                <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded">BYOK</span>
              )}
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Claude is the default for Smart Allocations (rate-limited). Switch to Rule-based anytime, or paste your own OpenAI/Groq key (session only).
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {provider === 'ollama' ? (
              ollamaConnected ? (
                <span className="text-green-400 flex items-center gap-1"><FiWifi /> Ollama up</span>
              ) : (
                <span className="text-red-400 flex items-center gap-1"><FiWifiOff /> Ollama down</span>
              )
            ) : provider === 'demo' ? (
              <span className="text-green-400 flex items-center gap-1"><FiCheck /> Ready</span>
            ) : hasKey || aiStatus?.has_server_key ? (
              <span className="text-green-400 flex items-center gap-1"><FiKey /> Key set</span>
            ) : (
              <span className="text-yellow-400 flex items-center gap-1"><FiKey /> Key needed</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Provider</label>
            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value)}
              className="w-full bg-discord-darker text-white text-sm px-3 py-2 rounded border border-discord-light focus:border-purple-500 focus:outline-none"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Model</label>
            <select
              value={aiModel || ''}
              onChange={(e) => setAiModel(e.target.value)}
              disabled={provider === 'demo'}
              className="w-full bg-discord-darker text-white text-sm px-3 py-2 rounded border border-discord-light focus:border-purple-500 focus:outline-none disabled:opacity-50"
            >
              {provider === 'demo' && <option value="rule-based">rule-based</option>}
              {(aiModels || []).map((m) => (
                <option key={m.id} value={m.id} disabled={m.installed === false}>
                  {m.label || m.id}
                  {m.installed === false ? ' (pull required)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(provider === 'openai' || provider === 'groq' || provider === 'anthropic') && (
          <div className="mt-4">
            <label className="text-xs text-gray-500 mb-1 block flex items-center gap-2">
              <FiKey className="w-3 h-3" />
              Your{' '}
              {provider === 'openai' ? 'OpenAI' : provider === 'groq' ? 'Groq' : 'Anthropic'}{' '}
              API key (session only — optional if the server already has a key)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder={
                    provider === 'openai' ? 'sk-...' : provider === 'groq' ? 'gsk_...' : 'sk-ant-...'
                  }
                  className="w-full bg-discord-darker text-white text-sm px-3 py-2 pr-10 rounded border border-discord-light focus:border-purple-500 focus:outline-none"
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                >
                  {showKey ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              <button type="button" onClick={handleSaveKey} className="btn-primary text-sm px-4">
                Save
              </button>
              {hasKey && (
                <button type="button" onClick={handleClearKey} className="btn-secondary text-sm px-3">
                  Clear
                </button>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Keys are never written to the server database. Get keys at{' '}
              {provider === 'openai' ? (
                <a className="text-purple-400 hover:underline" href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">platform.openai.com</a>
              ) : provider === 'groq' ? (
                <a className="text-purple-400 hover:underline" href="https://console.groq.com/keys" target="_blank" rel="noreferrer">console.groq.com</a>
              ) : (
                <a className="text-purple-400 hover:underline" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">console.anthropic.com</a>
              )}
            </p>
          </div>
        )}

        {aiStatus?.ai_usage && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-discord-darker rounded-lg p-3 border border-discord-light/40">
                <p className="text-xs text-gray-500">Site monthly</p>
                <p className="text-white font-semibold">
                  {aiStatus.ai_usage.global_used}
                  {aiStatus.ai_usage.global_limit > 0 ? ` / ${aiStatus.ai_usage.global_limit}` : ' (unlimited)'}
                </p>
              </div>
              <div className="bg-discord-darker rounded-lg p-3 border border-discord-light/40">
                <p className="text-xs text-gray-500">This browser session</p>
                <p className="text-white font-semibold">
                  {aiStatus.ai_usage.session_used ?? 0}
                  {aiStatus.ai_usage.session_limit > 0
                    ? ` / ${aiStatus.ai_usage.session_limit}`
                    : ' (unlimited)'}
                </p>
              </div>
              <div className="bg-discord-darker rounded-lg p-3 border border-discord-light/40">
                <p className="text-xs text-gray-500">Your IP monthly</p>
                <p className="text-white font-semibold">
                  {aiStatus.ai_usage.ip_used}
                  {aiStatus.ai_usage.ip_limit > 0 ? ` / ${aiStatus.ai_usage.ip_limit}` : ' (unlimited)'}
                </p>
              </div>
            </div>
            <p className="text-xs text-gray-500">
              {aiStatus.limit_help
                || 'Full features are available next month, or upload your own API key in Integrations to keep testing the demo.'}
            </p>
          </div>
        )}

        {provider === 'ollama' && !ollamaConnected && (
          <p className="text-xs text-yellow-400 mt-3">
            Ollama is for local/dev only. On Netlify/Render public demos, use Demo or BYOK OpenAI/Groq.
          </p>
        )}

        <button
          type="button"
          onClick={() => fetchAiStatus().then(() => toast.success('AI status refreshed'))}
          className="mt-4 text-sm text-gray-400 hover:text-white flex items-center gap-2"
        >
          <FiRefreshCw className="w-4 h-4" />
          Refresh status
        </button>
      </motion.div>

      <div className="mb-4">
        <h2 className="text-lg font-semibold text-white">Other integrations</h2>
        <p className="text-sm text-gray-500">Placeholders for a full product roadmap</p>
      </div>

      <motion.div
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
        }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {integrations.map((integration) => (
          <motion.div
            key={integration.id}
            variants={{ hidden: { y: 16, opacity: 0 }, visible: { y: 0, opacity: 1 } }}
            className={`bg-discord-dark rounded-lg p-6 border ${integration.borderColor} opacity-70`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-12 h-12 ${integration.bgColor} rounded-lg flex items-center justify-center`}>
                <integration.icon className={`h-6 w-6 ${integration.color}`} />
              </div>
              <div>
                <h3 className="text-white font-semibold">{integration.name}</h3>
                <p className="text-xs text-gray-500 flex items-center gap-1">
                  <FiLock className="h-3 w-3" /> Coming Soon
                </p>
              </div>
            </div>
            <p className="text-gray-400 text-sm mb-4">{integration.description}</p>
            <button
              type="button"
              onClick={() => handleConnect(integration)}
              disabled={connecting === integration.id}
              className="w-full bg-gray-600/20 text-gray-500 border border-gray-600/30 px-3 py-2 rounded-md text-sm cursor-not-allowed flex items-center justify-center gap-2"
            >
              <FiLock className="h-4 w-4" />
              Coming Soon
            </button>
          </motion.div>
        ))}
      </motion.div>

      <div className="mt-8 bg-discord-dark rounded-lg p-6 border border-discord-purple/30">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white mb-1">API docs</h2>
            <p className="text-gray-400 text-sm">Open the live FastAPI Swagger UI</p>
          </div>
          <button
            type="button"
            onClick={() => window.open(`${API_URL || ''}/docs`, '_blank')}
            className="bg-discord-purple hover:bg-indigo-600 text-white px-4 py-2 rounded-md font-medium"
          >
            View API Docs
          </button>
        </div>
      </div>
    </div>
  );
};

export default Integrations;
