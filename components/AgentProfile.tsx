
import React, { useState, useEffect, useRef } from 'react';
import { AgentProfile as AgentProfileType, Mission, MissionStatus, P2PMessage } from '../types';
import { LeaderboardIcon, ShareIcon, MessageIcon, SpinnerIcon, UserIcon, EditIcon, SettingsIcon, EyeIcon, EyeOffIcon, FacebookIcon, PlusIcon, CameraIcon, PhoneIcon } from './icons';
import { sendP2PMessage, getMessagesForAgent, updateAgent, markMessageAsRead } from '../services/database';

const MissionEntry: React.FC<{ mission: Mission, onClick: () => void }> = ({ mission, onClick }) => {
    return (
        <div 
            onClick={onClick}
            className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 hover:border-amber-400 hover:bg-gray-800 transition-all cursor-pointer group"
        >
            <div className="flex justify-between items-start gap-4">
                <p className="text-gray-300 flex-1 group-hover:text-white transition-colors line-clamp-2 font-medium">
                    {mission.title || mission.description}
                </p>
                <div className="text-right">
                    <p className="font-bold text-red-400">{mission.points} PP</p>
                </div>
            </div>
             <p className="text-xs text-gray-500 mt-2 italic group-hover:text-gray-400">Click to view full report & evidence</p>
        </div>
    )
}

const UserSearchModal: React.FC<{
    agents: AgentProfileType[],
    onClose: () => void,
    onSelect: (agent: AgentProfileType) => void
}> = ({ agents, onClose, onSelect }) => {
    const [search, setSearch] = useState('');
    const filtered = agents.filter(a => a.name.toLowerCase().includes(search.toLowerCase()));

    return (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center p-4 z-[60] backdrop-blur-sm" onClick={onClose}>
            <div className="bg-gray-900 border-2 border-cyan-500 rounded-xl p-6 max-w-md w-full shadow-2xl relative flex flex-col max-h-[80vh]" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4 border-b border-gray-700 pb-2">
                    <h3 className="text-xl font-bold text-cyan-400 flex items-center gap-2">
                        <UserIcon className="w-5 h-5"/> SELECT RECIPIENT
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-white">✕</button>
                </div>
                
                <input 
                    autoFocus
                    type="text" 
                    placeholder="Search Agent Handle..." 
                    className="w-full bg-black border border-gray-700 rounded p-3 text-white focus:border-cyan-500 outline-none mb-4"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />

                <div className="flex-grow overflow-y-auto space-y-2 pr-1">
                    {filtered.length > 0 ? filtered.map(agent => (
                        <button
                            key={agent.id}
                            onClick={() => onSelect(agent)}
                            className="w-full text-left px-4 py-3 hover:bg-cyan-900/30 border border-transparent hover:border-cyan-500/30 text-gray-300 rounded flex justify-between items-center group transition-all"
                        >
                            <span className="font-bold group-hover:text-cyan-300">{agent.name}</span>
                            <span className="text-xs bg-gray-800 px-2 py-1 rounded text-gray-500 group-hover:text-cyan-400">{agent.peacePoints} PP</span>
                        </button>
                    )) : (
                        <div className="text-gray-500 text-center py-4 italic">No agents found</div>
                    )}
                </div>
            </div>
        </div>
    );
};

const EditProfileModal: React.FC<{
    agent: AgentProfileType,
    onClose: () => void,
    onSave: (updatedAgent: AgentProfileType) => void
}> = ({ agent, onClose, onSave }) => {
    const [firstName, setFirstName] = useState(agent.firstName || '');
    const [lastName, setLastName] = useState(agent.lastName || '');
    const [phone, setPhone] = useState(agent.phone || '');
    const [email, setEmail] = useState(agent.email || '');
    const [isPhonePublic, setIsPhonePublic] = useState(agent.isPhonePublic || false);
    const [newPassword, setNewPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [bio, setBio] = useState(agent.bio || '');
    const [avatar, setAvatar] = useState<string | undefined>(agent.avatar);
    
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setAvatar(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSave = () => {
        const updated = {
            ...agent,
            firstName,
            lastName,
            phone,
            email,
            isPhonePublic,
            bio,
            avatar,
            password: newPassword.trim() ? newPassword.trim() : agent.password
        };
        onSave(updated);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center p-4 z-50 backdrop-blur-md" onClick={onClose}>
            <div className="bg-gray-900 border-2 border-amber-500 rounded-xl p-6 max-w-lg w-full shadow-2xl relative flex flex-col gap-4 overflow-y-auto max-h-[90vh]" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center border-b border-gray-700 pb-2">
                    <h3 className="text-xl font-bold text-amber-500 flex items-center gap-2">
                        <EditIcon className="w-5 h-5"/> EDIT AGENT PROFILE
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-white">✕</button>
                </div>

                <div className="space-y-4">
                     {/* Avatar Upload */}
                    <div className="flex flex-col items-center gap-2">
                        <div 
                            className="w-24 h-24 rounded-full border-2 border-dashed border-gray-600 bg-gray-800 flex items-center justify-center overflow-hidden cursor-pointer hover:border-amber-500 transition-colors"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {avatar ? (
                                <img src={avatar} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <div className="text-center text-gray-500">
                                    <CameraIcon className="w-8 h-8 mx-auto mb-1"/>
                                    <span className="text-[10px]">UPLOAD PHOTO</span>
                                </div>
                            )}
                        </div>
                        <input 
                            type="file" 
                            accept="image/*" 
                            ref={fileInputRef} 
                            onChange={handleAvatarUpload} 
                            className="hidden" 
                        />
                         <button type="button" onClick={() => fileInputRef.current?.click()} className="text-xs text-amber-500 hover:text-amber-400 font-bold uppercase">Change Profile Photo</button>
                    </div>

                    <div>
                        <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Agent Handle (Read Only)</label>
                        <input type="text" value={agent.name} disabled className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-gray-400 cursor-not-allowed" />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                             <label className="text-xs text-gray-500 font-bold uppercase block mb-1">First Name</label>
                             <input 
                                type="text" 
                                value={firstName} 
                                onChange={e => setFirstName(e.target.value)}
                                className="w-full bg-black border border-gray-700 rounded p-2 text-white focus:border-amber-500 outline-none" 
                                placeholder="First Name"
                            />
                        </div>
                        <div>
                             <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Last Name</label>
                             <input 
                                type="text" 
                                value={lastName} 
                                onChange={e => setLastName(e.target.value)}
                                className="w-full bg-black border border-gray-700 rounded p-2 text-white focus:border-amber-500 outline-none" 
                                placeholder="Last Name"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Why I Joined The Resistance</label>
                        <textarea
                            value={bio}
                            onChange={e => setBio(e.target.value)}
                            className="w-full bg-black border border-gray-700 rounded p-2 text-white focus:border-amber-500 outline-none h-24 text-sm"
                            placeholder="Share your motivation..."
                        />
                    </div>

                    <div>
                        <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Total Peace Points</label>
                         <div className="w-full bg-red-900/20 border border-red-500/50 rounded p-2 text-red-400 font-bold flex items-center gap-2">
                             <LeaderboardIcon className="w-4 h-4"/>
                             {agent.peacePoints}
                         </div>
                    </div>

                    <div>
                        <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Change Passcode</label>
                        <div className="relative">
                            <input 
                                type={showPassword ? "text" : "password"}
                                value={newPassword}
                                onChange={e => setNewPassword(e.target.value)}
                                className="w-full bg-black border border-gray-700 rounded p-2 text-white focus:border-amber-500 outline-none"
                                placeholder="Leave blank to keep current"
                            />
                            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                                {showPassword ? <EyeOffIcon className="w-4 h-4"/> : <EyeIcon className="w-4 h-4"/>}
                            </button>
                        </div>
                    </div>

                    <div className="border-t border-gray-700 pt-4">
                        <label className="text-xs text-gray-500 font-bold uppercase block mb-1">Contact Info</label>
                        <input 
                            type="tel" 
                            value={phone} 
                            onChange={e => setPhone(e.target.value)}
                            className="w-full bg-black border border-gray-700 rounded p-2 text-white focus:border-amber-500 outline-none mb-2"
                            placeholder="Mobile Number"
                        />
                        <div className="flex items-center gap-2 mb-3">
                            <input 
                                type="checkbox" 
                                id="publicPhone"
                                checked={isPhonePublic}
                                onChange={e => setIsPhonePublic(e.target.checked)}
                                className="rounded bg-gray-700 border-gray-600 text-amber-500 focus:ring-0"
                            />
                            <label htmlFor="publicPhone" className="text-sm text-gray-300">Make mobile number public on dossier?</label>
                        </div>
                        
                        <input 
                            type="email" 
                            value={email} 
                            onChange={e => setEmail(e.target.value)}
                            className="w-full bg-black border border-gray-700 rounded p-2 text-white focus:border-amber-500 outline-none mb-2"
                            placeholder="Email Address"
                        />
                    </div>
                </div>

                <button 
                    onClick={handleSave}
                    className="w-full bg-amber-600 hover:bg-amber-500 text-black font-bold py-3 rounded mt-2 transition-colors uppercase tracking-widest"
                >
                    Save Profile Changes
                </button>
            </div>
        </div>
    )
}

const MissionDetailModal: React.FC<{ 
    mission: Mission, 
    agentId: string,
    onClose: () => void,
    onDiscuss: () => void,
    onShareInternal: () => void,
    canDiscuss: boolean
}> = ({ mission, agentId, onClose, onDiscuss, onShareInternal, canDiscuss }) => {
    
    const handleShare = () => {
        const baseUrl = window.location.origin + window.location.pathname;
        const deepLink = `${baseUrl}?agentId=${agentId}&missionId=${mission.id}`;
        
        // Use Facebook Sharer URL to post directly to Facebook
        const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(deepLink)}&quote=${encodeURIComponent(`Check out this completed Resistance Mission! "${mission.title}"`)}`;
        
        // Open in a new popup window
        window.open(facebookUrl, '_blank', 'width=600,height=400');
    };

    return (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center p-4 z-50 backdrop-blur-md" onClick={onClose}>
            <div className="bg-gray-900 border-2 border-amber-500 rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative flex flex-col gap-6" onClick={e => e.stopPropagation()}>
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white font-bold text-xl">✕</button>
                <div>
                    <h2 className="text-3xl font-bold text-amber-500 mb-2">{mission.title || "Mission Directive"}</h2>
                    <div className="flex gap-2">
                        <span className="bg-red-900/50 text-red-300 px-3 py-1 rounded text-xs border border-red-500/30 uppercase tracking-widest font-bold">{mission.category}</span>
                        <span className="bg-gray-800 text-gray-300 px-3 py-1 rounded text-xs border border-gray-600 uppercase tracking-widest">{mission.subcategory}</span>
                    </div>
                </div>

                <div className="bg-black/60 rounded-xl border border-gray-700 overflow-hidden">
                    <div className="bg-gray-800/80 px-4 py-2 border-b border-gray-700 flex justify-between items-center">
                        <h3 className="text-sm font-bold text-white uppercase tracking-widest">Agent Submission</h3>
                        <span className="text-xs text-green-400 font-mono">STATUS: VERIFIED</span>
                    </div>
                    <div className="p-6 space-y-6">
                        {mission.submissionImage && (
                            <div className="w-full">
                                <img src={mission.submissionImage} alt="Visual Evidence" className="w-full rounded-lg border border-gray-600 shadow-lg" />
                                <p className="text-xs text-gray-500 mt-2 text-center uppercase tracking-widest">Visual Evidence Attached</p>
                            </div>
                        )}
                        {mission.submissionText ? (
                            <div className="bg-gray-900/80 p-6 rounded-lg border-l-4 border-amber-500 shadow-inner">
                                <p className="text-white font-mono text-lg leading-relaxed whitespace-pre-wrap">"{mission.submissionText}"</p>
                            </div>
                        ) : (
                            <p className="text-gray-500 italic text-center">No textual report filed.</p>
                        )}
                    </div>
                </div>

                <div className="bg-gray-800/30 p-4 rounded-lg border border-gray-700/50">
                    <p className="text-xs text-gray-500 font-bold uppercase mb-1">Original Directive</p>
                    <p className="text-gray-300 italic">{mission.description}</p>
                </div>
                
                <div className="grid grid-cols-1 gap-2 mt-2">
                    <button 
                        onClick={handleShare}
                        className="bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold py-4 rounded-lg flex items-center justify-center gap-2 transition-colors uppercase tracking-widest text-sm"
                    >
                        <FacebookIcon className="w-5 h-5" />
                        Share to Facebook
                    </button>

                    <div className="flex gap-2">
                        <button 
                            onClick={onShareInternal}
                            className="flex-1 bg-cyan-900/50 hover:bg-cyan-800 text-cyan-200 border border-cyan-500/50 font-bold py-4 rounded-lg flex items-center justify-center gap-2 transition-colors uppercase tracking-widest text-sm"
                        >
                            <ShareIcon className="w-5 h-5" />
                            Forward to Agent
                        </button>
                        
                        {canDiscuss && (
                             <button 
                                onClick={onDiscuss}
                                className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-600 font-bold py-4 rounded-lg flex items-center justify-center gap-2 transition-colors uppercase tracking-widest text-sm"
                            >
                                <MessageIcon className="w-5 h-5" />
                                Discuss Directive
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

const MessageComposer: React.FC<{ 
    sender: AgentProfileType, 
    recipient: AgentProfileType, 
    onClose: () => void,
    initialContent?: string
}> = ({ sender, recipient, onClose, initialContent }) => {
    const [content, setContent] = useState(initialContent || '');
    const [sending, setSending] = useState(false);

    const handleSend = async () => {
        if (!content.trim()) return;
        setSending(true);
        try {
            const msg: P2PMessage = {
                id: `MSG-${Date.now()}`,
                fromId: sender.id,
                fromName: sender.name,
                toId: recipient.id,
                content: content.trim(),
                timestamp: Date.now(),
                read: false
            };
            await sendP2PMessage(msg);
            alert("Message transmitted securely.");
            onClose();
        } catch (e) {
            console.error(e);
            alert("Transmission failed.");
        }
        setSending(false);
    };

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[70] backdrop-blur-sm" onClick={onClose}>
            <div className="bg-gray-900 border-2 border-cyan-500 rounded-xl p-6 max-w-md w-full shadow-2xl relative" onClick={e => e.stopPropagation()}>
                <h3 className="text-xl font-bold text-cyan-400 mb-4 flex items-center gap-2">
                    <MessageIcon className="w-5 h-5"/> 
                    SECURE MESSAGE
                </h3>
                <p className="text-sm text-gray-400 mb-4">To: <span className="text-white font-bold">{recipient.name}</span></p>
                
                <textarea 
                    value={content}
                    onChange={e => setContent(e.target.value)}
                    placeholder="Enter encrypted message..."
                    className="w-full bg-black border border-gray-700 rounded p-3 text-white h-48 focus:border-cyan-500 outline-none mb-4 font-mono text-sm"
                />
                
                <div className="flex gap-2">
                    <button onClick={onClose} className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded font-bold uppercase tracking-widest text-sm">Cancel</button>
                    <button 
                        onClick={handleSend} 
                        disabled={sending || !content.trim()}
                        className="flex-1 py-3 bg-cyan-700 hover:bg-cyan-600 text-white rounded font-bold flex items-center justify-center gap-2 uppercase tracking-widest text-sm"
                    >
                        {sending ? <SpinnerIcon className="w-4 h-4 animate-spin"/> : 'Transmit'}
                    </button>
                </div>
            </div>
        </div>
    );
};

interface AgentProfileProps {
  agent: AgentProfileType;
  currentUser?: AgentProfileType; // To determine message capability
  allAgents: AgentProfileType[];
  onBack: () => void;
  isOwnProfile: boolean;
  initialMissionId?: string; // For deep linking/auto-opening
  onUpdate: (agent: AgentProfileType) => Promise<void>;
  onMessagesRead?: () => void; // New prop for syncing read status
}

export const AgentProfile: React.FC<AgentProfileProps> = ({ agent, currentUser, allAgents, onBack, isOwnProfile, initialMissionId, onUpdate, onMessagesRead }) => {
    const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
    const [showMessageComposer, setShowMessageComposer] = useState(false);
    const [showEditProfile, setShowEditProfile] = useState(false);
    const [showUserSearch, setShowUserSearch] = useState(false);
    
    // Messaging States
    const [messageDraft, setMessageDraft] = useState('');
    const [messageRecipient, setMessageRecipient] = useState<AgentProfileType | null>(null);
    const [inboxMessages, setInboxMessages] = useState<P2PMessage[]>([]);
    
    const [activeTab, setActiveTab] = useState<'dossier' | 'inbox'>('dossier');
    const [currentProfileData, setCurrentProfileData] = useState<AgentProfileType>(agent);

    // Sync if prop updates
    useEffect(() => {
        setCurrentProfileData(agent);
    }, [agent]);

    const pendingMissions = currentProfileData.missions.filter(m => m.status === MissionStatus.PENDING_REVIEW);
    const completedMissions = currentProfileData.missions.filter(m => m.status === MissionStatus.COMPLETED);

    useEffect(() => {
        if (initialMissionId) {
            const found = currentProfileData.missions.find(m => m.id === initialMissionId);
            if (found) {
                setSelectedMission(found);
            }
        }
    }, [initialMissionId, currentProfileData]);

    // Fetch Messages & Mark Read Logic
    useEffect(() => {
        if (isOwnProfile) {
            getMessagesForAgent(currentProfileData.id).then(async (msgs) => {
                setInboxMessages(msgs);

                // If currently viewing inbox and there are unread messages, mark them as read
                if (activeTab === 'inbox') {
                    const unread = msgs.filter(m => !m.read);
                    if (unread.length > 0) {
                        await Promise.all(unread.map(m => markMessageAsRead(m.id)));
                        
                        // Notify parent to update nav badge
                        if (onMessagesRead) onMessagesRead();
                        
                        // Update local state to show them as read immediately
                        setInboxMessages(prev => prev.map(m => ({...m, read: true})));
                    }
                }
            });
        }
    }, [currentProfileData.id, isOwnProfile, activeTab, onMessagesRead]);

    const handleDiscussMission = () => {
        if (selectedMission) {
            const quote = `Regarding your directive "${selectedMission.title}":\n\n`;
            setMessageDraft(quote);
            setMessageRecipient(currentProfileData);
            setSelectedMission(null); 
            setShowMessageComposer(true);
        }
    }

    const handleShareInternal = () => {
        if (selectedMission) {
            const baseUrl = window.location.origin + window.location.pathname;
            const deepLink = `${baseUrl}?agentId=${currentProfileData.id}&missionId=${selectedMission.id}`;
            const msg = `Check out this mission directive:\n\nTitle: ${selectedMission.title}\nLink: ${deepLink}`;
            
            setMessageDraft(msg);
            // Open search to pick who to send to
            setSelectedMission(null);
            setShowUserSearch(true);
        }
    }

    const handleGeneralMessage = () => {
        setMessageDraft('');
        setMessageRecipient(currentProfileData);
        setShowMessageComposer(true);
    }

    const handleComposeNew = () => {
        setMessageDraft('');
        setShowUserSearch(true);
    }

    const handleRecipientSelected = (recipient: AgentProfileType) => {
        setMessageRecipient(recipient);
        setShowUserSearch(false);
        setShowMessageComposer(true);
    }

    const handleProfileUpdate = async (updated: AgentProfileType) => {
        // Sync to DB and Parent App State
        await onUpdate(updated);
        // Also update local state for immediate feedback
        setCurrentProfileData(updated);
    }

    return (
        <div className="flex-grow flex flex-col items-center p-4 bg-black/50 rounded-lg border border-red-500/30 overflow-y-auto h-full relative">
            {selectedMission && (
                <MissionDetailModal 
                    mission={selectedMission} 
                    agentId={currentProfileData.id}
                    onClose={() => setSelectedMission(null)} 
                    onDiscuss={handleDiscussMission}
                    onShareInternal={handleShareInternal}
                    canDiscuss={!isOwnProfile && !!currentUser}
                />
            )}
            
            {showUserSearch && (
                <UserSearchModal 
                    agents={allAgents.filter(a => a.id !== (currentUser?.id))}
                    onClose={() => setShowUserSearch(false)}
                    onSelect={handleRecipientSelected}
                />
            )}

            {showMessageComposer && currentUser && messageRecipient && (
                <MessageComposer 
                    sender={currentUser} 
                    recipient={messageRecipient} 
                    initialContent={messageDraft}
                    onClose={() => {
                        setShowMessageComposer(false);
                        setMessageDraft('');
                        setMessageRecipient(null);
                    }} 
                />
            )}

            {showEditProfile && (
                <EditProfileModal 
                    agent={currentProfileData}
                    onClose={() => setShowEditProfile(false)}
                    onSave={handleProfileUpdate}
                />
            )}

            {/* HEADER */}
            <div className="text-center mb-6 w-full max-w-2xl relative">
                {isOwnProfile && (
                    <button 
                        onClick={() => setShowEditProfile(true)}
                        className="absolute right-0 top-0 p-2 text-gray-500 hover:text-amber-500 transition-colors flex items-center gap-1"
                        title="Edit Profile"
                    >
                        <SettingsIcon className="w-5 h-5"/> <span className="text-xs uppercase font-bold">Edit Profile</span>
                    </button>
                )}

                <div className="mx-auto mb-4 w-24 h-24 rounded-full border-2 border-amber-500/50 overflow-hidden bg-amber-900/20 relative">
                    {currentProfileData.avatar ? (
                        <img src={currentProfileData.avatar} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                        <div className="flex items-center justify-center h-full w-full">
                            <UserIcon className="w-12 h-12 text-amber-400" />
                        </div>
                    )}
                </div>

                <h2 className="text-3xl font-bold text-amber-300 tracking-wider mb-1">{isOwnProfile ? 'MY DOSSIER' : 'AGENT DOSSIER'}</h2>
                <p className="text-gray-400 text-sm">Subject: <span className="font-bold text-white uppercase">{currentProfileData.name}</span></p>
                
                {/* Name Display */}
                {(currentProfileData.firstName || currentProfileData.lastName) && (
                     <p className="text-white font-bold mt-1 text-lg">
                        {currentProfileData.firstName} {currentProfileData.lastName}
                     </p>
                )}
                
                {/* Bio Display */}
                {currentProfileData.bio && (
                    <div className="mt-3 bg-gray-900/40 p-3 rounded-lg border border-gray-700/50 max-w-md mx-auto">
                        <p className="text-xs text-amber-500 font-bold uppercase mb-1">Why I Joined The Resistance</p>
                        <p className="text-gray-300 text-sm italic">"{currentProfileData.bio}"</p>
                    </div>
                )}

                {/* Phone Display (Conditional) */}
                {currentProfileData.phone && (currentProfileData.isPhonePublic || isOwnProfile) && (
                    <p className={`text-sm mt-3 ${isOwnProfile && !currentProfileData.isPhonePublic ? 'text-gray-600 italic' : 'text-gray-400'}`}>
                        <PhoneIcon className="w-3 h-3 inline mr-1"/>
                        {currentProfileData.phone}
                        {isOwnProfile && !currentProfileData.isPhonePublic && <span className="text-xs ml-2 border border-gray-700 rounded px-1">PRIVATE</span>}
                    </p>
                )}
                
                {/* Email Display (Private or Public logic same as phone for now if requested, but mostly for self) */}
                 {currentProfileData.email && isOwnProfile && (
                    <p className="text-sm mt-1 text-gray-600 italic">
                        <span className="font-bold">@</span> {currentProfileData.email}
                        <span className="text-xs ml-2 border border-gray-700 rounded px-1">PRIVATE</span>
                    </p>
                )}


                <div className="inline-block bg-red-900/30 px-4 py-1 rounded-full mt-3 border border-red-500/30">
                     <span className="font-bold text-red-400 text-sm">{currentProfileData.peacePoints} PEACE POINTS</span>
                </div>
            </div>

            {/* TABS (If Own Profile) */}
            {isOwnProfile && (
                <div className="flex w-full max-w-2xl mb-6 border-b border-gray-700">
                    <button 
                        onClick={() => setActiveTab('dossier')}
                        className={`flex-1 py-3 font-bold text-sm border-b-2 transition-colors uppercase tracking-widest ${activeTab === 'dossier' ? 'border-amber-500 text-amber-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Mission Log
                    </button>
                    <button 
                        onClick={() => setActiveTab('inbox')}
                        className={`flex-1 py-3 font-bold text-sm border-b-2 transition-colors uppercase tracking-widest ${activeTab === 'inbox' ? 'border-cyan-500 text-cyan-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Inbox ({inboxMessages.filter(m => !m.read).length})
                    </button>
                </div>
            )}

            <div className="w-full max-w-2xl space-y-6 flex-grow pb-32">
                {activeTab === 'inbox' && isOwnProfile ? (
                    <div className="space-y-4">
                        <button 
                            onClick={handleComposeNew}
                            className="w-full py-4 border-2 border-dashed border-cyan-500/30 hover:border-cyan-500 bg-cyan-900/10 hover:bg-cyan-900/20 text-cyan-400 rounded-lg flex items-center justify-center gap-2 font-bold uppercase tracking-widest transition-all mb-4"
                        >
                            <PlusIcon className="w-5 h-5"/> Compose New Message
                        </button>

                        {inboxMessages.length === 0 ? (
                            <p className="text-gray-500 text-center py-12 italic border border-dashed border-gray-800 rounded">No secure messages received.</p>
                        ) : (
                            inboxMessages.map(msg => (
                                <div key={msg.id} className={`p-4 rounded border-l-4 shadow-lg ${msg.read ? 'bg-gray-800/30 border-gray-600' : 'bg-gray-800/60 border-cyan-500'}`}>
                                    <div className="flex justify-between mb-2 border-b border-gray-700/50 pb-2">
                                        <span className={`font-bold text-sm ${msg.read ? 'text-gray-400' : 'text-cyan-400'}`}>FROM: {msg.fromName}</span>
                                        <span className="text-xs text-gray-500">{new Date(msg.timestamp).toLocaleDateString()} {new Date(msg.timestamp).toLocaleTimeString()}</span>
                                    </div>
                                    <p className="text-gray-300 text-sm whitespace-pre-wrap">{msg.content}</p>
                                </div>
                            ))
                        )}
                    </div>
                ) : (
                    <>
                        {isOwnProfile && pendingMissions.length > 0 && (
                            <div className="mb-6 animate-fade-in">
                                <h3 className="text-xs font-bold text-cyan-400 uppercase mb-3 tracking-widest border-b border-gray-800 pb-1 flex items-center gap-2">
                                    <SpinnerIcon className="w-3 h-3 animate-spin"/> Pending Review
                                </h3>
                                <div className="space-y-3">
                                    {pendingMissions.map(mission => (
                                        <MissionEntry key={mission.id} mission={mission} onClick={() => setSelectedMission(mission)} />
                                    ))}
                                </div>
                            </div>
                        )}
                        
                        <div>
                            <h3 className="text-xs font-bold text-green-500 uppercase mb-3 tracking-widest border-b border-gray-800 pb-1">Completed Directives</h3>
                            {completedMissions.length > 0 ? (
                                <div className="space-y-3">
                                    {completedMissions.map(mission => (
                                        <MissionEntry key={mission.id} mission={mission} onClick={() => setSelectedMission(mission)} />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-gray-500 text-center p-12 border border-dashed border-gray-700 rounded-lg italic">
                                    No completed missions on record.
                                </p>
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* FIXED BOTTOM ACTIONS */}
            <div className="w-full max-w-2xl mt-4 sticky bottom-0 bg-black/90 p-4 border-t border-gray-800 backdrop-blur-sm">
                {!isOwnProfile && currentUser && (
                     <button
                        onClick={handleGeneralMessage}
                        className="w-full mb-3 px-8 py-4 bg-cyan-900 hover:bg-cyan-800 text-cyan-100 font-bold tracking-widest rounded shadow-[0_0_15px_rgba(22,78,99,0.5)] border border-cyan-500 flex items-center justify-center gap-3 transition-all transform hover:scale-[1.02]"
                    >
                        <MessageIcon className="w-5 h-5" />
                        MESSAGE AGENT
                    </button>
                )}
                
                <button
                    onClick={onBack}
                    className="w-full px-8 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold tracking-wider rounded border border-gray-600 transition-all uppercase text-sm"
                >
                    BACK TO NETWORK
                </button>
            </div>
        </div>
    );
};
