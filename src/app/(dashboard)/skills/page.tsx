'use client';

import { useState, useEffect } from 'react';
import {
  Zap, Plus, Shield, ChevronDown, Users, Trash2
} from 'lucide-react';
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer
} from 'recharts';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AppSelect } from '@/components/ui/app-select';
import type { SkillCategory, ProficiencyLevel } from '@/types';
import { PROFICIENCY_LABELS } from '@/types';
import { cn } from '@/lib/utils';

interface UserSkillData {
  id: string;
  skillId: string;
  skillName: string;
  category: 'technical' | 'soft' | 'domain' | 'certification' | 'tool';
  proficiency: 1 | 2 | 3 | 4 | 5;
  source: string;
  verified: boolean;
  endorsements: number;
  lastUsed: string | null;
}

interface SkillOption {
  id: string;
  name: string;
  category: string;
}

const categoryConfig: Record<SkillCategory, { label: string; color: string; bg: string }> = {
  technical: { label: 'Technical', color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-500/10' },
  soft: { label: 'Soft Skills', color: 'text-pink-600 dark:text-pink-400', bg: 'bg-pink-500/10' },
  domain: { label: 'Domain', color: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-500/10' },
  certification: { label: 'Certifications', color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500/10' },
  tool: { label: 'Tools', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10' },
};

const profColors = ['', '#ef4444', '#f97316', '#f59e0b', '#3b82f6', '#10b981'];

function ProficiencyBar({ level }: { level: ProficiencyLevel }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(i => (
        <div key={i} className="h-2 w-6 rounded-sm transition-all"
          style={{ background: i <= level ? profColors[level] : 'hsl(var(--muted))' }} />
      ))}
    </div>
  );
}

export default function SkillsPage() {
  const [skills, setSkills] = useState<UserSkillData[]>([]);
  const [availableSkills, setAvailableSkills] = useState<SkillOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<SkillCategory | 'all'>('all');
  const [expandedSkill, setExpandedSkill] = useState<string | null>(null);
  const [showAddSkill,    setShowAddSkill]    = useState(false);
  const [skillQuery,      setSkillQuery]      = useState('');
  const [newSkillId,      setNewSkillId]      = useState('');
  const [customSkillName, setCustomSkillName] = useState('');
  const [customCategory,  setCustomCategory]  = useState('technical');
  const [newProficiency,  setNewProficiency]  = useState<number>(3);
  const [adding,          setAdding]          = useState(false);
  const [updating,        setUpdating]        = useState<string | null>(null);
  const [deleting,        setDeleting]        = useState<string | null>(null);
  const [confirmDelete,   setConfirmDelete]   = useState<string | null>(null); // skillId awaiting confirmation

  async function fetchSkills() {
    const res = await fetch('/api/users/skills')
    if (res.ok) {
      setSkills(await res.json())
    }
  }

  useEffect(() => {
    async function init() {
      setLoading(true)
      await Promise.all([
        fetchSkills(),
        fetch('/api/skills').then(r => r.ok ? r.json() : []).then(setAvailableSkills),
      ])
      setLoading(false)
    }
    init()
  }, [])

  async function handleAddSkill() {
    if (!newSkillId && !customSkillName.trim()) return;
    setAdding(true);
    try {
      let skillId = newSkillId;
      let skillName = skillQuery;
      let skillCategory = customCategory;

      // If it's a custom skill name, create it in the taxonomy first
      if (!skillId && customSkillName.trim()) {
        const createRes = await fetch('/api/skills', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: customSkillName.trim(), category: customCategory }),
        });
        if (!createRes.ok) return;
        const created = await createRes.json();
        skillId       = created.id;
        skillName     = created.name;
        skillCategory = created.category;
        // Update taxonomy list in background (no await — non-blocking)
        fetch('/api/skills').then(r => r.ok ? r.json() : []).then(setAvailableSkills);
      }

      const res = await fetch('/api/users/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skillId, proficiency: newProficiency }),
      });

      if (res.ok) {
        const created = await res.json();
        // Optimistic: append to list immediately
        setSkills(prev => [
          ...prev,
          {
            id:           created.id,
            skillId,
            skillName,
            category:     skillCategory as UserSkillData['category'],
            proficiency:  newProficiency as ProficiencyLevel,
            source:       'self',
            verified:     false,
            endorsements: 0,
            lastUsed:     null,
          },
        ]);
        setNewSkillId('');
        setCustomSkillName('');
        setSkillQuery('');
        setCustomCategory('technical');
        setNewProficiency(3);
        setShowAddSkill(false);
        // Sync with server in background
        fetchSkills();
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleUpdateProficiency(userSkillId: string, proficiency: number) {
    setUpdating(userSkillId);
    // Optimistic: update immediately in UI
    setSkills(prev => prev.map(s =>
      s.id === userSkillId ? { ...s, proficiency: proficiency as ProficiencyLevel } : s
    ));
    try {
      const res = await fetch(`/api/users/skills/${userSkillId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proficiency }),
      });
      if (!res.ok) {
        // Revert on failure
        await fetchSkills();
      }
    } catch {
      await fetchSkills();
    } finally {
      setUpdating(null);
    }
  }

  async function handleDeleteSkill(userSkillId: string) {
    setDeleting(userSkillId);
    setConfirmDelete(null);
    setExpandedSkill(null);
    // Optimistic: remove immediately from UI
    const backup = skills;
    setSkills(prev => prev.filter(s => s.id !== userSkillId));
    try {
      const res = await fetch(`/api/users/skills/${userSkillId}`, { method: 'DELETE' });
      if (!res.ok) {
        // Revert on failure — restore backup and re-expand
        setSkills(backup);
        setExpandedSkill(userSkillId);
      }
    } catch {
      setSkills(backup);
      setExpandedSkill(userSkillId);
    } finally {
      setDeleting(null);
    }
  }


  const filtered = activeCategory === 'all'
    ? skills
    : skills.filter(s => s.category === activeCategory);

  const radarData = skills.slice(0, 8).map(s => ({
    skill: s.skillName.split('/')[0].substring(0, 8),
    value: (s.proficiency / 5) * 100,
    full: 100,
  }));

  const categories = ['all', 'technical', 'soft', 'domain', 'tool'] as const;
  const categoryCounts = categories.reduce((acc, cat) => {
    acc[cat] = cat === 'all' ? skills.length : skills.filter(s => s.category === cat).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div>
      <Topbar title="Skills" />
      <div className="p-6 space-y-6">
        {/* Header + radar side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Skill radar */}
          <div className="lg:col-span-1 bg-card border border-border rounded-2xl p-5">
            <h3 className="font-semibold mb-3">Skill Radar</h3>
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                <Radar name="Skills" dataKey="full" fill="transparent" stroke="hsl(var(--border))" strokeDasharray="3 3" />
                <Radar name="You" dataKey="value" fill="#6366f1" fillOpacity={0.2} stroke="#6366f1" strokeWidth={2}
                  dot={{ r: 3, fill: '#6366f1' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Stats */}
          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total Skills', value: skills.length, color: 'text-indigo-500' },
                { label: 'Verified', value: skills.filter(s => s.verified).length, color: 'text-emerald-500' },
                { label: 'Endorsements', value: skills.reduce((s, skill) => s + skill.endorsements, 0), color: 'text-blue-500' },
                { label: 'Expert Level', value: skills.filter(s => s.proficiency === 5).length, color: 'text-amber-500' },
              ].map(s => (
                <div key={s.label} className="bg-card border border-border rounded-xl p-4 text-center">
                  <div className={cn('text-2xl font-bold', s.color)}>{s.value}</div>
                  <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Category filter tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          {categories.map(cat => (
            <button key={cat}
              onClick={() => setActiveCategory(cat)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-medium transition-all capitalize',
                activeCategory === cat
                  ? 'bg-indigo-500 text-white'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              )}>
              {cat === 'all' ? 'All' : categoryConfig[cat as SkillCategory].label}
              <span className={cn('ml-1.5', activeCategory === cat ? 'text-white/70' : 'text-muted-foreground/60')}>
                {categoryCounts[cat]}
              </span>
            </button>
          ))}
        </div>

        {/* Skills list */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between">
            <span className="text-sm font-semibold">My Skills ({filtered.length})</span>
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5"
              onClick={() => setShowAddSkill(v => !v)}>
              <Plus className="w-3.5 h-3.5" /> Add Skill
            </Button>
          </div>

          {showAddSkill && (() => {
            // Skills not already in the user's profile
            const unowned = availableSkills.filter(s => !skills.find(us => us.skillId === s.id));
            // Filter by what the user is typing
            const suggestions = skillQuery.trim()
              ? unowned.filter(s => s.name.toLowerCase().includes(skillQuery.toLowerCase()))
              : unowned.slice(0, 8);
            const exactMatch = availableSkills.some(
              s => s.name.toLowerCase() === skillQuery.toLowerCase()
            );
            const hasSelection = newSkillId || customSkillName.trim();

            return (
              <div className="px-5 py-4 border-b border-border bg-muted/20 space-y-3">
                <div className="flex items-start gap-3 flex-wrap">
                  {/* Combobox */}
                  <div className="relative flex-1 min-w-48">
                    <input
                      value={skillQuery}
                      onChange={e => {
                        setSkillQuery(e.target.value);
                        setNewSkillId('');
                        setCustomSkillName('');
                      }}
                      placeholder="Search or type a skill name…"
                      className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                    {/* Dropdown */}
                    {skillQuery.trim() && !newSkillId && !customSkillName && (
                      <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-xl shadow-xl overflow-hidden max-h-52 overflow-y-auto">
                        {suggestions.map(s => (
                          <button key={s.id} type="button"
                            onClick={() => { setNewSkillId(s.id); setSkillQuery(s.name); setCustomSkillName(''); }}
                            className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left hover:bg-muted transition-colors">
                            <span className="flex-1">{s.name}</span>
                            <span className="text-[10px] text-muted-foreground capitalize px-2 py-0.5 rounded-full bg-muted">
                              {s.category}
                            </span>
                          </button>
                        ))}
                        {!exactMatch && skillQuery.trim() && (
                          <button type="button"
                            onClick={() => { setCustomSkillName(skillQuery.trim()); setNewSkillId(''); }}
                            className="w-full flex items-center gap-1.5 px-3 py-2.5 text-sm text-left text-indigo-600 hover:bg-indigo-500/5 border-t border-border transition-colors">
                            <Plus className="w-3.5 h-3.5" />
                            Add &quot;{skillQuery.trim()}&quot; as new skill
                          </button>
                        )}
                        {suggestions.length === 0 && exactMatch === false && !skillQuery.trim() && (
                          <div className="px-3 py-2.5 text-sm text-muted-foreground">No matches</div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Category — only needed for custom skills */}
                  {customSkillName && !newSkillId && (
                    <AppSelect
                      value={customCategory}
                      onChange={setCustomCategory}
                      options={[
                        { value: 'technical',     label: 'Technical'     },
                        { value: 'soft',          label: 'Soft Skill'    },
                        { value: 'domain',        label: 'Domain'        },
                        { value: 'certification', label: 'Certification' },
                        { value: 'tool',          label: 'Tool'          },
                      ]}
                      className="w-36"
                    />
                  )}

                  {/* Proficiency */}
                  <AppSelect
                    value={String(newProficiency)}
                    onChange={v => setNewProficiency(Number(v))}
                    options={([1, 2, 3, 4, 5] as const).map(p => ({ value: String(p), label: `${p} — ${PROFICIENCY_LABELS[p]}` }))}
                    className="w-44"
                  />

                  <Button size="sm" className="h-9 text-xs" onClick={handleAddSkill}
                    disabled={!hasSelection || adding}>
                    {adding ? 'Adding…' : 'Add'}
                  </Button>
                  <Button size="sm" variant="ghost" className="h-9 text-xs"
                    onClick={() => { setShowAddSkill(false); setSkillQuery(''); setNewSkillId(''); setCustomSkillName(''); }}>
                    Cancel
                  </Button>
                </div>

                {/* Selection hint */}
                {hasSelection && (
                  <p className="text-xs text-muted-foreground">
                    {newSkillId
                      ? <span>✓ Selected: <strong>{skillQuery}</strong></span>
                      : <span>✚ Creating new skill: <strong>{customSkillName}</strong> — pick a category above</span>}
                  </p>
                )}
              </div>
            );
          })()}

          <div className="divide-y divide-border">
            {loading ? (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                <div className="inline-block w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-2" />
                <div>Loading skills...</div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                No skills found. Add your first skill above.
              </div>
            ) : (
              filtered.map((skill) => {
                const cc = categoryConfig[skill.category];
                const expanded = expandedSkill === skill.id;
                const isUpdating = updating === skill.id;
                return (
                  <div key={skill.id} className="cursor-pointer">
                    <div
                      className="flex items-center gap-4 px-5 py-4 hover:bg-muted/30 transition-colors"
                      onClick={() => { setExpandedSkill(expanded ? null : skill.id); }}>
                      {/* Skill name */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{skill.skillName}</span>
                          {skill.verified && <Shield className="w-3.5 h-3.5 text-emerald-500" />}
                          <Badge className={cn('text-[9px] px-1.5 py-0 border-0 capitalize', cc.bg, cc.color)}>
                            {cc.label}
                          </Badge>
                          <Badge variant="secondary" className="text-[9px] px-1.5 py-0 capitalize">{skill.source.replace('_', ' ')}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Last used: {skill.lastUsed ? new Date(skill.lastUsed).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Unknown'}
                        </div>
                      </div>

                      {/* Proficiency */}
                      <div className="flex items-center gap-3">
                        <ProficiencyBar level={skill.proficiency} />
                        <span className="text-xs font-medium text-muted-foreground min-w-20">
                          {PROFICIENCY_LABELS[skill.proficiency]}
                        </span>
                      </div>

                      {/* Endorsements */}
                      <div className="flex items-center gap-1 text-xs text-muted-foreground min-w-12">
                        <Users className="w-3.5 h-3.5" />
                        {skill.endorsements}
                      </div>

                      <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', expanded && 'rotate-180')} />
                    </div>

                    {/* Expanded */}
                    {expanded && (
                      <div className="px-5 pb-4 bg-muted/20 border-t border-border/50">
                        <div className="pt-3 flex items-center gap-3 flex-wrap">
                          <div className="text-xs text-muted-foreground">
                            Proficiency: {skill.proficiency}/5 — {PROFICIENCY_LABELS[skill.proficiency]}
                          </div>
                          {[1, 2, 3, 4, 5].map(p => (
                            <button key={p}
                              disabled={isUpdating}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (skill.proficiency !== p) {
                                  handleUpdateProficiency(skill.id, p);
                                }
                              }}
                              className={cn(
                                'px-3 py-1 rounded-lg text-xs font-medium transition-all border',
                                skill.proficiency === p
                                  ? 'text-white border-transparent'
                                  : 'border-border text-muted-foreground hover:border-indigo-500/30',
                                isUpdating && 'opacity-50 cursor-not-allowed'
                              )}
                              style={skill.proficiency === p ? { background: profColors[p] } : {}}>
                              {p} — {PROFICIENCY_LABELS[p as ProficiencyLevel]}
                            </button>
                          ))}
                          {isUpdating && (
                            <div className="ml-auto w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                          )}
                          {/* Remove — open modal */}
                          <button
                            onClick={(e) => { e.stopPropagation(); setConfirmDelete(skill.id); }}
                            disabled={deleting === skill.id}
                            className="ml-auto flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium text-red-500 border border-red-500/20 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            {deleting === skill.id ? 'Removing…' : 'Remove skill'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Remove Skill confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h2 className="font-semibold">Remove Skill</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {skills.find(s => s.id === confirmDelete)?.skillName ?? 'this skill'}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              This will remove the skill from your profile. Any endorsements and history associated with it will also be lost.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmDelete(null)}>
                Cancel
              </Button>
              <Button
                className="flex-1 bg-red-500 hover:bg-red-600 text-white"
                disabled={deleting === confirmDelete}
                onClick={() => handleDeleteSkill(confirmDelete)}
              >
                {deleting === confirmDelete ? 'Removing…' : 'Remove'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
