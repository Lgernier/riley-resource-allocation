import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import {
  FiX, FiCpu, FiCheckCircle, FiArrowRight, FiZap, FiChevronDown, FiChevronRight,
  FiExternalLink,
} from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi';
import { useNavigate } from 'react-router-dom';

const COLORS = { sold: '#5865F2', current: '#ed4245', proposed: '#3ba55d', team: '#a855f7' };

const ThinkingSteps = ({ steps }) => {
  const [open, setOpen] = React.useState(false);
  if (!steps?.length) return null;
  return (
    <div className="mt-3 border-t border-discord-light/40 pt-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-xs text-purple-300"
      >
        {open ? <FiChevronDown /> : <FiChevronRight />}
        {steps.length} AI reasoning step{steps.length !== 1 ? 's' : ''}
      </button>
      {open && (
        <div className="mt-2 space-y-1 max-h-32 overflow-y-auto">
          {steps.map((s, i) => (
            <div key={i} className="text-xs text-gray-500 bg-discord-darker rounded p-2">
              {s.tool ? `Tool: ${s.tool}` : s.thought || s.type}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ProjectOptimizeModal = ({
  project,
  isOpen,
  onClose,
  loading,
  useAi,
  onToggleAi,
  result,
  onApplyMove,
  onApplyAll,
  applying,
}) => {
  const navigate = useNavigate();

  const moves = result?.moves || result?.rule_based?.suggested_moves || [];
  const summary = result?.summary || result?.rule_based?.summary || {};
  const aiAnswer = result?.answer;
  const steps = result?.steps || [];

  const sold = project?.total_sold_hours || 0;
  const currentAlloc = project?.total_allocated_hours || 0;
  const moveHours = moves.reduce((s, m) => s + (m.hours || 0), 0);
  const proposedAlloc = currentAlloc + moveHours;
  const gap = Math.max(sold - currentAlloc, 0);
  const gapAfter = Math.max(sold - proposedAlloc, 0);

  const coverageData = useMemo(
    () => [
      { name: 'Sold Hours', hours: sold, key: 'sold' },
      { name: 'Allocated Now', hours: currentAlloc, key: 'current' },
      { name: 'After Optimize', hours: proposedAlloc, key: 'proposed' },
    ],
    [sold, currentAlloc, proposedAlloc]
  );

  const teamChartData = useMemo(() => {
    const byTeam = {};
    (project?.teams || []).forEach((t) => {
      byTeam[t] = { name: t, proposed: 0, existing: 0 };
    });
    moves.forEach((m) => {
      const team = m.to_team;
      if (!byTeam[team]) byTeam[team] = { name: team, proposed: 0, existing: 0 };
      byTeam[team].proposed += m.hours || 0;
    });
    const meta = project?.metadata?.teamAllocations || {};
    Object.entries(meta).forEach(([team, data]) => {
      if (!byTeam[team]) byTeam[team] = { name: team, proposed: 0, existing: 0 };
      byTeam[team].existing = data?.hours || 0;
    });
    return Object.values(byTeam).filter((t) => t.proposed > 0 || t.existing > 0 || project?.teams?.includes(t.name));
  }, [moves, project]);

  if (!isOpen || !project) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-discord-dark border border-discord-light rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sticky top-0 bg-discord-dark border-b border-discord-light p-5 flex items-start justify-between z-10">
            <div>
              <div className="flex items-center gap-2 text-purple-400 text-sm mb-1">
                <HiOutlineSparkles />
                Resource Optimization
              </div>
              <h2 className="text-xl font-bold text-white">{project.name}</h2>
              <p className="text-gray-400 text-sm">{project.client}</p>
            </div>
            <button type="button" onClick={onClose} className="text-gray-400 hover:text-white p-1">
              <FiX className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-5">
            {/* Mode toggle */}
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-sm text-gray-400 mr-2">Engine:</span>
              <button
                type="button"
                onClick={() => onToggleAi(false)}
                className={`px-3 py-1.5 rounded-lg text-sm ${!useAi ? 'bg-discord-purple text-white' : 'bg-discord-darker text-gray-400'}`}
              >
                <FiZap className="inline w-3 h-3 mr-1" />
                Quick (rule-based)
              </button>
              <button
                type="button"
                onClick={() => onToggleAi(true)}
                className={`px-3 py-1.5 rounded-lg text-sm ${useAi ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white' : 'bg-discord-darker text-gray-400'}`}
              >
                <FiCpu className="inline w-3 h-3 mr-1" />
                AI (Ollama)
              </button>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500" />
                <p className="text-gray-400">
                  {useAi ? 'AI analyzing teams, skills & capacity…' : 'Computing optimal moves…'}
                </p>
              </div>
            ) : (
              <>
                {/* KPI row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: 'Sold', value: `${sold}h`, color: 'text-blue-400' },
                    { label: 'Allocated', value: `${currentAlloc}h`, color: 'text-red-400' },
                    { label: 'Gap', value: `${gap}h`, color: 'text-yellow-400' },
                    { label: 'After optimize', value: `${proposedAlloc}h`, color: 'text-green-400' },
                  ].map((k) => (
                    <div key={k.label} className="bg-discord-darker rounded-lg p-3 border border-discord-light/50">
                      <p className="text-xs text-gray-500">{k.label}</p>
                      <p className={`text-lg font-bold ${k.color}`}>{k.value}</p>
                    </div>
                  ))}
                </div>

                {/* Coverage chart */}
                <div className="bg-discord-darker rounded-lg p-4 border border-discord-light/50">
                  <h3 className="text-sm font-semibold text-white mb-3">Hours coverage</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={coverageData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#40444b" />
                      <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                      <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{ background: '#2f3136', border: '1px solid #40444b' }}
                        labelStyle={{ color: '#fff' }}
                      />
                      <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
                        {coverageData.map((entry) => (
                          <Cell key={entry.key} fill={COLORS[entry.key]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  {gapAfter < gap && (
                    <p className="text-xs text-green-400 mt-2">
                      Closes {gap - gapAfter}h of the {gap}h staffing gap
                    </p>
                  )}
                </div>

                {/* Team breakdown */}
                {teamChartData.length > 0 && (
                  <div className="bg-discord-darker rounded-lg p-4 border border-discord-light/50">
                    <h3 className="text-sm font-semibold text-white mb-3">Hours by team (proposed moves)</h3>
                    <ResponsiveContainer width="100%" height={180}>
                      <BarChart data={teamChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#40444b" />
                        <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                        <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} />
                        <Tooltip contentStyle={{ background: '#2f3136', border: '1px solid #40444b' }} />
                        <Bar dataKey="proposed" name="Proposed hours" fill={COLORS.team} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {aiAnswer && (
                  <div className="bg-purple-900/20 border border-purple-500/30 rounded-lg p-4">
                    <p className="text-sm text-gray-200 whitespace-pre-wrap">{aiAnswer}</p>
                    <ThinkingSteps steps={steps} />
                  </div>
                )}

                {/* Moves */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-white">
                      Recommended moves ({moves.length})
                    </h3>
                    {moves.length > 0 && (
                      <button
                        type="button"
                        onClick={onApplyAll}
                        disabled={applying}
                        className="btn-primary text-sm flex items-center gap-2"
                      >
                        <FiCheckCircle className="w-4 h-4" />
                        {applying ? 'Applying…' : 'Apply all'}
                      </button>
                    )}
                  </div>

                  {moves.length === 0 ? (
                    <p className="text-gray-500 text-sm py-4 text-center">
                      No moves suggested. Ensure employees are in the Pool or teams have capacity.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {moves.map((move, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center gap-3 bg-discord-darker rounded-lg p-3 border border-discord-light/40"
                        >
                          <div className="flex-1 min-w-[200px]">
                            <p className="text-white font-medium text-sm">{move.from_employee}</p>
                            <div className="flex items-center gap-2 text-xs text-gray-400 mt-1">
                              <span>{move.from_team}</span>
                              <FiArrowRight className="w-3 h-3 text-purple-400" />
                              <span className="text-purple-300">{move.to_team}</span>
                              <span className="text-white font-medium">{move.hours}h</span>
                            </div>
                            {move.reason && (
                              <p className="text-xs text-gray-500 mt-1">{move.reason}</p>
                            )}
                          </div>
                          {move.confidence != null && (
                            <span className="text-xs bg-discord-light px-2 py-1 rounded text-gray-300">
                              {Math.round((move.confidence || 0.85) * 100)}% match
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onApplyMove(move)}
                            disabled={applying}
                            className="btn-secondary text-xs py-1.5"
                          >
                            Apply
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="border-t border-discord-light p-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/ai-assistant', { state: { projectId: project.id, projectName: project.name } });
              }}
              className="flex items-center gap-2 text-sm text-purple-400 hover:text-purple-300"
            >
              <FiExternalLink className="w-4 h-4" />
              Open in Smart Allocations
            </button>
            <button type="button" onClick={onClose} className="btn-secondary ml-auto text-sm">
              Close
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default ProjectOptimizeModal;
