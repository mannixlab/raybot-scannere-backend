
import React, { useState, useRef, useEffect } from 'react';
import { AgentProfile, Mission, MissionStatus, MissionCategory, MissionSubcategory } from '../types';
import { SpiderIcon, CameraIcon, SpinnerIcon, MissionIcon, PlusIcon, ChevronDownIcon } from './icons';
import { getRandomChallenge, generateRandomMissionObject } from '../services/database';

interface MissionControlProps {
    agent: AgentProfile;
    onUpdateAgent: (agent: AgentProfile) => Promise<void>;
    onMissionSubmit: (id: string, text: string, image?: string | null) => Promise<void>;
}

export const MissionControl: React.FC<MissionControlProps> = ({ agent, onUpdateAgent, onMissionSubmit }) => {
    // --------------------------------------------------------------------------
    // STATE: Auto-Population Logic
    // --------------------------------------------------------------------------
    const hasInitializedRef = useRef(false);

    useEffect(() => {
        if (hasInitializedRef.current) return;
        hasInitializedRef.current = true;

        const activeOrAssigned = agent.missions.filter(m => 
            m.status === MissionStatus.ASSIGNED || m.status === MissionStatus.IN_PROGRESS
        );

        // If no active missions, auto-populate one immediately
        if (activeOrAssigned.length === 0) {
            const autoMission = generateRandomMissionObject();
            const updatedMissions = [...agent.missions, autoMission];
            onUpdateAgent({ ...agent, missions: updatedMissions });
        }
    }, [agent, onUpdateAgent]);

    // --------------------------------------------------------------------------
    // STATE: "Obtain New Directive" Flow
    // --------------------------------------------------------------------------
    const [isObtainingNew, setIsObtainingNew] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<MissionCategory | null>(null);
    const [selectedSubcategory, setSelectedSubcategory] = useState<MissionSubcategory | null>(null);
    const [draftMission, setDraftMission] = useState<Mission | null>(null);

    // --------------------------------------------------------------------------
    // HANDLERS
    // --------------------------------------------------------------------------
    
    const startNewFlow = () => {
        setIsObtainingNew(true);
        setSelectedCategory(null);
        setSelectedSubcategory(null);
        setDraftMission(null);
    };

    const handleGenerateDraft = (cat: MissionCategory, sub: MissionSubcategory) => {
        const challengeData = getRandomChallenge(cat, sub);
        const newMission: Mission = {
            id: `M-SELF-${Date.now()}`,
            title: challengeData.title,
            description: challengeData.desc,
            points: challengeData.points,
            status: MissionStatus.IN_PROGRESS, // Treat as "Active" for the form
            category: cat,
            subcategory: sub,
            issue: sub
        };
        setDraftMission(newMission);
    };

    const cancelDraft = () => {
        setIsObtainingNew(false);
        setDraftMission(null);
        setSelectedCategory(null);
        setSelectedSubcategory(null);
    };

    // --------------------------------------------------------------------------
    // SEPARATE DATA
    // --------------------------------------------------------------------------
    // Filter missions that are already in the agent's list (Auto-populated or previously assigned)
    const existingActiveMissions = agent.missions.filter(m => 
        m.status === MissionStatus.ASSIGNED || m.status === MissionStatus.IN_PROGRESS
    );
    
    const completedMissions = agent.missions.filter(m => m.status === MissionStatus.COMPLETED);

    return (
        <div className="flex flex-col h-full bg-black text-white p-4 overflow-y-auto">
            
            {/* Header */}
            <div className="border-b-2 border-red-900/50 pb-6 mb-8 flex items-start gap-4">
                <div className="p-3 bg-red-900/20 rounded-full border border-red-500 animate-pulse">
                    <SpiderIcon className="w-8 h-8 text-red-500" />
                </div>
                <div>
                    <h2 className="text-xl font-bold text-red-500 tracking-widest uppercase">High Commander Veronica</h2>
                    <p className="text-gray-400 text-sm mt-1">
                        "Agent, directives are available. Execute orders immediately or request new intelligence parameters below."
                    </p>
                </div>
            </div>

            {/* SECTION 1: OBTAIN NEW DIRECTIVE (The Creation Flow) */}
            <div className="mb-8">
                {!isObtainingNew ? (
                     <button 
                        onClick={startNewFlow}
                        className="w-full py-4 border-2 border-dashed border-yellow-600/50 bg-yellow-900/10 hover:bg-yellow-900/20 hover:border-yellow-500 text-yellow-500 rounded-xl font-bold tracking-widest flex items-center justify-center gap-3 transition-all group"
                     >
                        <PlusIcon className="w-6 h-6 group-hover:scale-110 transition-transform" />
                        OBTAIN NEW DIRECTIVE
                     </button>
                ) : (
                    <div className="border border-yellow-500/50 rounded-xl p-6 bg-gray-900/30 animate-fade-in">
                        <div className="flex justify-between items-center mb-4">
                             <h3 className="text-yellow-500 font-bold text-lg flex items-center gap-2">
                                <MissionIcon className="w-5 h-5" />
                                CONFIGURE PARAMETERS
                            </h3>
                            <button onClick={cancelDraft} className="text-gray-500 hover:text-white text-xs font-bold uppercase">Cancel</button>
                        </div>

                        {/* FLOW STEP 1: CATEGORY */}
                        {!selectedCategory && (
                            <div className="animate-fade-in">
                                <label className="text-xs text-yellow-600 font-bold uppercase mb-3 block">Step 1: Select Protocol</label>
                                <div className="grid grid-cols-2 gap-3">
                                    {Object.values(MissionCategory).map(cat => (
                                        <button 
                                            key={cat}
                                            onClick={() => setSelectedCategory(cat)}
                                            className="p-6 bg-gray-800 hover:bg-gray-700 border border-gray-600 hover:border-yellow-500 rounded text-center font-bold text-gray-300 hover:text-yellow-400 transition-all shadow-lg"
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* FLOW STEP 2: ISSUE */}
                        {selectedCategory && !selectedSubcategory && (
                            <div className="animate-fade-in">
                                <button 
                                    onClick={() => setSelectedCategory(null)} 
                                    className="text-xs text-gray-500 mb-3 flex items-center gap-1 hover:text-yellow-500"
                                >
                                    <ChevronDownIcon className="w-3 h-3 rotate-90"/> CHANGE PROTOCOL ({selectedCategory})
                                </button>
                                <label className="text-xs text-yellow-600 font-bold uppercase mb-3 block">Step 2: Select Target Issue</label>
                                <div className="flex flex-wrap gap-2">
                                    {Object.values(MissionSubcategory).map(sub => (
                                        <button
                                            key={sub}
                                            onClick={() => {
                                                setSelectedSubcategory(sub);
                                                handleGenerateDraft(selectedCategory, sub);
                                            }}
                                            className="px-4 py-3 bg-gray-800 hover:bg-gray-700 border border-gray-600 hover:border-red-500 rounded-full text-xs font-bold uppercase text-gray-300 hover:text-white transition-all"
                                        >
                                            {sub}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* FLOW STEP 3: SUBMISSION FORM (Appears "Underneath" / replaces selection) */}
                        {draftMission && (
                             <div className="animate-fade-in mt-2">
                                 <SubmissionForm 
                                    mission={draftMission} 
                                    onComplete={async (report, img) => {
                                        // 1. Add mission to agent profile first (since it was just a draft)
                                        // 2. Then mark as completed
                                        // We simulate this by creating it as COMPLETED in one go
                                        const completedMission: Mission = {
                                            ...draftMission,
                                            status: MissionStatus.COMPLETED,
                                            submissionText: report,
                                            submissionImage: img || undefined,
                                            reviewComment: "VERIFIED BY RESISTANCE AI."
                                        };
                                        const newMissions = [...agent.missions, completedMission];
                                        const newPoints = agent.peacePoints + completedMission.points;
                                        
                                        await onUpdateAgent({
                                            ...agent,
                                            missions: newMissions,
                                            peacePoints: newPoints
                                        });
                                        
                                        // Don't auto-reset immediately so user can see success state.
                                        // The SubmissionForm handles the success UI.
                                        // After they click "Done" in submission form, we can reset.
                                    }}
                                    onDone={() => cancelDraft()}
                                />
                             </div>
                        )}
                    </div>
                )}
            </div>

            {/* SECTION 2: EXISTING ASSIGNMENTS (Auto-Populated) */}
            {existingActiveMissions.length > 0 && (
                <div className="mb-10">
                    <h3 className="text-white font-bold text-lg mb-4 flex items-center gap-2 border-b border-gray-800 pb-2">
                        ASSIGNED DIRECTIVES
                    </h3>
                    <div className="space-y-8">
                        {existingActiveMissions.map(mission => (
                            <SubmissionForm 
                                key={mission.id}
                                mission={mission}
                                onComplete={async (report, img) => {
                                    await onMissionSubmit(mission.id, report, img);
                                }}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* SECTION 3: COMPLETED LOGS */}
            {completedMissions.length > 0 && (
                <div className="mt-8">
                    <h3 className="text-green-500 font-bold text-lg mb-4 flex items-center gap-2 border-b border-gray-800 pb-2">
                        <MissionIcon className="w-4 h-4"/>
                        MISSION LOGS
                    </h3>
                    <div className="space-y-3 opacity-60 hover:opacity-100 transition-opacity">
                        {completedMissions.map(mission => (
                            <div key={mission.id} className="bg-gray-900 border border-green-900 p-4 rounded-lg flex justify-between items-center">
                                <div>
                                    <div className="text-green-400 font-bold text-sm mb-1">MISSION COMPLETE</div>
                                    <p className="text-gray-300 text-sm line-clamp-1">{mission.description}</p>
                                    <p className="text-[10px] text-gray-500">{new Date().toLocaleDateString()}</p>
                                </div>
                                <div className="text-right">
                                    <div className="text-green-500 font-bold">+{mission.points}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};


// -----------------------------------------------------------------------------
// SUB-COMPONENT: The Submission Form (with 10s Pending Logic)
// -----------------------------------------------------------------------------

const SubmissionForm: React.FC<{ 
    mission: Mission; 
    onComplete: (report: string, image?: string | null) => Promise<void>;
    onDone?: () => void;
}> = ({ mission, onComplete, onDone }) => {
    
    const [report, setReport] = useState('');
    const [image, setImage] = useState<string | null>(null);
    const [status, setStatus] = useState<'idle' | 'pending' | 'accepted'>('idle');
    const [progress, setProgress] = useState(0);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = () => {
        if (!report.trim()) return;
        
        setStatus('pending');
        setProgress(0);

        // Simulate 10 second pending state
        const duration = 10000;
        const intervalTime = 100;
        const steps = duration / intervalTime;
        let currentStep = 0;

        const timer = setInterval(() => {
            currentStep++;
            const pct = Math.min((currentStep / steps) * 100, 100);
            setProgress(pct);

            if (currentStep >= steps) {
                clearInterval(timer);
                setStatus('accepted');
                onComplete(report, image);
            }
        }, intervalTime);
    };

    if (status === 'accepted') {
        return (
            <div className="border-2 border-green-500 rounded-xl p-8 bg-black flex flex-col items-center justify-center text-center animate-pulse shadow-[0_0_20px_rgba(34,197,94,0.3)] min-h-[300px]">
                 <div className="w-16 h-16 rounded-full bg-green-900/30 border-2 border-green-500 flex items-center justify-center mb-4">
                    <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                 </div>
                 <h3 className="text-2xl font-bold text-green-500 mb-2">DIRECTIVE ACCEPTED</h3>
                 <p className="text-gray-400 mb-4">Intelligence verified. Added to Dossier.</p>
                 
                 {/* Full Report Preview */}
                 <div className="w-full bg-gray-900 border border-green-800 rounded p-4 mb-4 text-left max-w-md">
                     <p className="text-xs text-green-400 font-bold uppercase mb-1">Your Submission:</p>
                     <p className="text-gray-300 text-sm whitespace-pre-wrap italic">"{report}"</p>
                     {image && <div className="mt-2 text-xs text-green-500 flex items-center gap-1"><CameraIcon className="w-3 h-3"/> Image Evidence Archived</div>}
                 </div>

                 <div className="bg-green-900/20 px-6 py-2 rounded-full border border-green-500/50 mb-4">
                    <span className="text-green-400 font-bold text-xl">+{mission.points} POINTS ALLOCATED</span>
                 </div>

                 {onDone && (
                     <button onClick={onDone} className="text-xs text-gray-500 hover:text-white underline">
                         Start New Directive
                     </button>
                 )}
            </div>
        )
    }

    if (status === 'pending') {
        return (
            <div className="border-2 border-yellow-500 rounded-xl p-8 bg-black flex flex-col items-center justify-center text-center min-h-[300px]">
                 <SpinnerIcon className="w-12 h-12 text-yellow-500 animate-spin mb-6" />
                 <h3 className="text-xl font-bold text-yellow-500 mb-2 animate-pulse">TRANSMITTING TO RESISTANCE...</h3>
                 <p className="text-gray-400 text-sm mb-6">Encrypting data packet. Please hold.</p>
                 
                 {/* Progress Bar */}
                 <div className="w-full max-w-sm h-4 bg-gray-800 rounded-full overflow-hidden border border-gray-700">
                     <div 
                        className="h-full bg-gradient-to-r from-yellow-600 to-yellow-400 transition-all duration-100 ease-linear"
                        style={{ width: `${progress}%` }}
                     ></div>
                 </div>
                 <p className="text-xs text-yellow-600 mt-2 font-mono">{Math.floor(progress)}% UPLOADED</p>
            </div>
        )
    }

    // Default: Form View
    return (
        <div className="border-2 border-red-500 rounded-xl p-6 bg-black relative shadow-lg animate-fade-in">
             <div className="absolute top-0 right-0 bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                ACTIVE
            </div>
            
            <div className="flex flex-col gap-1 mb-6">
                <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest border border-gray-800 self-start px-2 py-1 rounded mb-1">
                    {mission.category} // {mission.subcategory}
                </span>
                <h4 className="text-xl font-bold text-white leading-tight">{mission.title}</h4>
            </div>

            <p className="text-gray-300 mb-6 border-l-2 border-red-500 pl-4 py-1 bg-red-900/10">
                {mission.description}
            </p>

            <div className="space-y-4">
                <div>
                    <textarea
                        value={report}
                        onChange={(e) => setReport(e.target.value)}
                        placeholder="> Enter report details here..."
                        className="w-full bg-gray-900 border border-gray-700 text-white p-3 rounded focus:border-red-500 focus:outline-none min-h-[100px] font-mono text-sm"
                    />
                </div>

                <div>
                    <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handleImageUpload}
                        className="hidden"
                    />
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className={`flex-1 py-3 border-2 border-dashed rounded-lg flex flex-col items-center justify-center gap-2 transition-colors ${image ? 'border-green-500 bg-green-900/10' : 'border-gray-700 hover:border-red-500 hover:bg-gray-900'}`}
                        >
                            {image ? (
                                <div className="flex items-center gap-2">
                                    <div className="w-4 h-4 rounded-full bg-green-500"></div>
                                    <span className="text-green-500 text-xs font-bold">PHOTO ATTACHED</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <CameraIcon className="w-5 h-5 text-gray-400" />
                                    <span className="text-gray-400 text-xs font-bold">UPLOAD VISUAL PROOF</span>
                                </div>
                            )}
                        </button>
                    </div>
                </div>
                
                <div className="flex items-center justify-between pt-2">
                     <div className="text-yellow-500 font-bold text-sm">REWARD: {mission.points} PTS</div>
                     <button
                        onClick={handleSubmit}
                        disabled={!report.trim()}
                        className="bg-red-600 hover:bg-red-500 disabled:bg-gray-800 disabled:text-gray-500 text-white font-bold py-3 px-6 rounded shadow-lg transition-all"
                    >
                        SUBMIT DIRECTIVE TO THE RESISTANCE
                    </button>
                </div>
            </div>
        </div>
    );
}
